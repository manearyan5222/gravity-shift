package com.aryanmane.gravityshift;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothHidDevice;
import android.bluetooth.BluetoothHidDeviceAppQosSettings;
import android.bluetooth.BluetoothHidDeviceAppSdpSettings;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Turns an Android 9+ (API 28+) device into a standard wireless Bluetooth HID Gamepad.
 * Zero Wi-Fi, zero Windows Firewall rules, zero PC receiver software, zero third-party servers.
 *
 * Report ID 1 (6 bytes total):
 *   byte[0]: buttons 0..7   (Jump, GravDOWN, View, GravUP, GravLEFT, GravRIGHT, GravFWD, GravBACK)
 *   byte[1]: buttons 8..15  (Sprint, Pause, Action/Shift, spare...)
 *   byte[2]: X  (-127..127) Left stick horizontal (Move X)
 *   byte[3]: Y  (-127..127) Left stick vertical   (Move Y)
 *   byte[4]: Z  (-127..127) Right stick horizontal (Look X)
 *   byte[5]: Rz (-127..127) Right stick vertical   (Look Y)
 */
public class BtGamepadBridge {
    public static final int REQ_BT_PERMISSIONS = 4101;
    public static final int REQ_BT_ENABLE = 4102;
    public static final int REQ_BT_DISCOVERABLE = 4103;
    private static final int REPORT_ID = 1;

    // Verified byte-aligned USB/BT HID Gamepad descriptor (Report ID 1: 16 buttons + 4 signed 8-bit axes)
    private static final byte[] HID_REPORT_DESCRIPTOR = new byte[] {
        (byte) 0x05, (byte) 0x01,       // Usage Page (Generic Desktop)
        (byte) 0x09, (byte) 0x05,       // Usage (Game Pad)
        (byte) 0xA1, (byte) 0x01,       // Collection (Application)
        (byte) 0x85, (byte) REPORT_ID,  //   Report ID (1)
        // 16 buttons (2 bytes)
        (byte) 0x05, (byte) 0x09,       //   Usage Page (Button)
        (byte) 0x19, (byte) 0x01,       //   Usage Minimum (Button 1)
        (byte) 0x29, (byte) 0x10,       //   Usage Maximum (Button 16)
        (byte) 0x15, (byte) 0x00,       //   Logical Minimum (0)
        (byte) 0x25, (byte) 0x01,       //   Logical Maximum (1)
        (byte) 0x75, (byte) 0x01,       //   Report Size (1)
        (byte) 0x95, (byte) 0x10,       //   Report Count (16)
        (byte) 0x81, (byte) 0x02,       //   Input (Data, Variable, Absolute)
        // 4 signed axes: X, Y, Z, Rz (4 bytes, -127..+127)
        (byte) 0x05, (byte) 0x01,       //   Usage Page (Generic Desktop)
        (byte) 0x09, (byte) 0x30,       //   Usage (X)
        (byte) 0x09, (byte) 0x31,       //   Usage (Y)
        (byte) 0x09, (byte) 0x32,       //   Usage (Z)
        (byte) 0x09, (byte) 0x35,       //   Usage (Rz)
        (byte) 0x15, (byte) 0x81,       //   Logical Minimum (-127)
        (byte) 0x25, (byte) 0x7F,       //   Logical Maximum (+127)
        (byte) 0x75, (byte) 0x08,       //   Report Size (8)
        (byte) 0x95, (byte) 0x04,       //   Report Count (4)
        (byte) 0x81, (byte) 0x02,       //   Input (Data, Variable, Absolute)
        (byte) 0xC0                     // End Collection
    };

    private final Activity activity;
    private final WebView webView;
    private final BluetoothAdapter adapter;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final byte[] reportBuf = new byte[6];

    private BluetoothHidDevice hidDevice;
    private BluetoothDevice activeHost;
    private volatile boolean registered = false;
    private volatile boolean connecting = false;
    private volatile boolean proxyRequested = false;
    private volatile String lastError = "";
    private volatile String hostName = "";

    public BtGamepadBridge(Activity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
        BluetoothManager bm = (BluetoothManager) activity.getSystemService(Context.BLUETOOTH_SERVICE);
        this.adapter = bm != null ? bm.getAdapter() : BluetoothAdapter.getDefaultAdapter();
    }

    @JavascriptInterface
    public boolean isSupported() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && adapter != null;
    }

    @JavascriptInterface
    public boolean isEnabled() {
        return adapter != null && adapter.isEnabled();
    }

    @JavascriptInterface
    public boolean hasPermissions() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
        return activity.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED
            && activity.checkSelfPermission(Manifest.permission.BLUETOOTH_ADVERTISE) == PackageManager.PERMISSION_GRANTED;
    }

    @JavascriptInterface
    public void requestPermissions() {
        activity.runOnUiThread(() -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                activity.requestPermissions(new String[] {
                    Manifest.permission.BLUETOOTH_CONNECT,
                    Manifest.permission.BLUETOOTH_ADVERTISE
                }, REQ_BT_PERMISSIONS);
            } else {
                notifyStatus();
            }
        });
    }

    @SuppressLint("MissingPermission")
    @JavascriptInterface
    public void requestEnableBluetooth() {
        activity.runOnUiThread(() -> {
            if (adapter == null) {
                lastError = "No Bluetooth hardware found on this device.";
                notifyStatus();
                return;
            }
            if (!hasPermissions()) {
                requestPermissions();
                return;
            }
            if (!adapter.isEnabled()) {
                try {
                    Intent enableIntent = new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE);
                    activity.startActivityForResult(enableIntent, REQ_BT_ENABLE);
                } catch (Throwable t) {
                    lastError = "Turn on Bluetooth in Android Settings.";
                    notifyStatus();
                }
            } else {
                start();
            }
        });
    }

    @SuppressLint("MissingPermission")
    @JavascriptInterface
    public void requestDiscoverable() {
        activity.runOnUiThread(() -> {
            if (!isSupported()) {
                lastError = "Requires Android 9+ with Bluetooth.";
                notifyStatus();
                return;
            }
            if (!hasPermissions()) {
                requestPermissions();
                return;
            }
            try {
                Intent intent = new Intent(BluetoothAdapter.ACTION_REQUEST_DISCOVERABLE);
                intent.putExtra(BluetoothAdapter.EXTRA_DISCOVERABLE_DURATION, 120);
                activity.startActivityForResult(intent, REQ_BT_DISCOVERABLE);
            } catch (Throwable t) {
                lastError = "Could not make phone discoverable. Open Android Bluetooth Settings.";
                notifyStatus();
            }
        });
    }

    @SuppressLint("MissingPermission")
    @JavascriptInterface
    public void start() {
        if (!isSupported()) {
            lastError = "Bluetooth Gamepad mode requires Android 9+ (API 28).";
            notifyStatus();
            return;
        }
        if (!hasPermissions()) {
            lastError = "Bluetooth permission required.";
            notifyStatus();
            return;
        }
        if (!adapter.isEnabled()) {
            lastError = "Bluetooth is turned off.";
            notifyStatus();
            return;
        }
        lastError = "";
        if (hidDevice != null && registered) {
            notifyStatus();
            return;
        }
        if (proxyRequested) {
            notifyStatus();
            return;
        }
        proxyRequested = true;
        try {
            boolean ok = adapter.getProfileProxy(activity, profileListener, BluetoothProfile.HID_DEVICE);
            if (!ok) {
                proxyRequested = false;
                lastError = "Your phone ROM does not expose Bluetooth HID Gamepad profile.";
                notifyStatus();
            }
        } catch (Throwable t) {
            proxyRequested = false;
            lastError = "Bluetooth HID init failed: " + safeMsg(t);
            notifyStatus();
        }
    }

    @SuppressLint("MissingPermission")
    @JavascriptInterface
    public void connectDevice(final String address) {
        if (address == null || address.trim().isEmpty()) return;
        if (!isSupported() || !hasPermissions() || !adapter.isEnabled()) {
            start();
            return;
        }
        if (hidDevice == null || !registered) {
            lastError = "Bluetooth gamepad is still registering — wait 1 second and tap again.";
            start();
            return;
        }
        try {
            BluetoothDevice target = adapter.getRemoteDevice(address.trim());
            connecting = true;
            lastError = "";
            hostName = safeDeviceName(target);
            if (activeHost != null && !activeHost.getAddress().equals(target.getAddress())) {
                hidDevice.disconnect(activeHost);
            }
            boolean initiated = hidDevice.connect(target);
            if (!initiated) {
                connecting = false;
                lastError = "Could not connect. On PC, make sure Bluetooth is on and pair this phone first.";
            }
            notifyStatus();
        } catch (Throwable t) {
            connecting = false;
            lastError = "Connect error: " + safeMsg(t);
            notifyStatus();
        }
    }

    @SuppressLint("MissingPermission")
    @JavascriptInterface
    public void disconnectHost() {
        releaseAllInputs();
        if (hidDevice != null && activeHost != null && hasPermissions()) {
            try {
                hidDevice.disconnect(activeHost);
            } catch (Throwable ignored) {
            }
        }
        connecting = false;
        activeHost = null;
        hostName = "";
        notifyStatus();
    }

    @SuppressLint("MissingPermission")
    @JavascriptInterface
    public String getPairedDevicesJson() {
        if (adapter == null || !hasPermissions() || !adapter.isEnabled()) {
            return "[]";
        }
        try {
            Set<BluetoothDevice> bonded = adapter.getBondedDevices();
            if (bonded == null || bonded.isEmpty()) return "[]";
            StringBuilder sb = new StringBuilder("[");
            boolean first = true;
            for (BluetoothDevice d : bonded) {
                if (!first) sb.append(',');
                first = false;
                String name = safeDeviceName(d);
                String addr = d.getAddress() == null ? "" : d.getAddress();
                sb.append("{\"name\":\"").append(escapeJson(name))
                  .append("\",\"address\":\"").append(escapeJson(addr)).append("\"}");
            }
            sb.append(']');
            return sb.toString();
        } catch (Throwable t) {
            return "[]";
        }
    }

    @JavascriptInterface
    public String getStatusJson() {
        boolean connected = activeHost != null && hidDevice != null;
        return "{\"supported\":" + isSupported()
            + ",\"enabled\":" + isEnabled()
            + ",\"hasPermissions\":" + hasPermissions()
            + ",\"registered\":" + registered
            + ",\"connecting\":" + connecting
            + ",\"connected\":" + connected
            + ",\"hostName\":\"" + escapeJson(hostName) + "\""
            + ",\"lastError\":\"" + escapeJson(lastError) + "\"}";
    }

    @SuppressLint("MissingPermission")
    @JavascriptInterface
    public void sendState(int buttonsMask, int moveX, int moveY, int lookX, int lookY) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return;
        BluetoothHidDevice dev = hidDevice;
        BluetoothDevice host = activeHost;
        if (dev == null || host == null || !registered || !hasPermissions()) return;
        synchronized (reportBuf) {
            reportBuf[0] = (byte) (buttonsMask & 0xFF);
            reportBuf[1] = (byte) ((buttonsMask >> 8) & 0xFF);
            reportBuf[2] = clampAxis(moveX);
            reportBuf[3] = clampAxis(moveY);
            reportBuf[4] = clampAxis(lookX);
            reportBuf[5] = clampAxis(lookY);
            try {
                dev.sendReport(host, REPORT_ID, reportBuf);
            } catch (Throwable ignored) {
            }
        }
    }

    public void releaseAllInputs() {
        sendState(0, 0, 0, 0, 0);
    }

    @SuppressLint("MissingPermission")
    @JavascriptInterface
    public void stop() {
        releaseAllInputs();
        proxyRequested = false;
        connecting = false;
        registered = false;
        BluetoothHidDevice dev = hidDevice;
        hidDevice = null;
        BluetoothDevice host = activeHost;
        activeHost = null;
        hostName = "";
        if (dev != null) {
            try {
                if (host != null && hasPermissions()) {
                    dev.disconnect(host);
                }
            } catch (Throwable ignored) {
            }
            try {
                if (hasPermissions()) {
                    dev.unregisterApp();
                }
            } catch (Throwable ignored) {
            }
            try {
                if (adapter != null) {
                    adapter.closeProfileProxy(BluetoothProfile.HID_DEVICE, dev);
                }
            } catch (Throwable ignored) {
            }
        }
        notifyStatus();
    }

    public void destroy() {
        stop();
        executor.shutdownNow();
    }

    public void onPermissionResult() {
        if (hasPermissions() && isEnabled()) {
            start();
        } else {
            lastError = hasPermissions() ? "Turn on Bluetooth to continue." : "Bluetooth permission denied.";
            notifyStatus();
        }
    }

    public void onActivityResult(int requestCode) {
        if (requestCode == REQ_BT_ENABLE && isEnabled()) {
            start();
        } else {
            notifyStatus();
        }
    }

    private final BluetoothProfile.ServiceListener profileListener = new BluetoothProfile.ServiceListener() {
        @SuppressLint("MissingPermission")
        @Override
        public void onServiceConnected(int profile, BluetoothProfile proxy) {
            if (profile != BluetoothProfile.HID_DEVICE || Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return;
            proxyRequested = false;
            hidDevice = (BluetoothHidDevice) proxy;
            try {
                BluetoothHidDeviceAppSdpSettings sdp = new BluetoothHidDeviceAppSdpSettings(
                    "Gravity Shift Pad",
                    "Wireless Bluetooth Gamepad",
                    "Aryan Mane",
                    BluetoothHidDevice.SUBCLASS1_NONE,
                    HID_REPORT_DESCRIPTOR
                );
                // Pass null QoS so Qualcomm/Windows BT stacks use safest default L2CAP negotiation
                boolean ok = hidDevice.registerApp(sdp, null, null, executor, hidCallback);
                if (!ok) {
                    lastError = "Android rejected Bluetooth HID registration. Close other gamepad apps (e.g. Phone Input) and retry.";
                    notifyStatus();
                }
            } catch (Throwable t) {
                lastError = "Failed to register HID gamepad: " + safeMsg(t);
                notifyStatus();
            }
        }

        @Override
        public void onServiceDisconnected(int profile) {
            if (profile == BluetoothProfile.HID_DEVICE) {
                hidDevice = null;
                activeHost = null;
                registered = false;
                connecting = false;
                hostName = "";
                notifyStatus();
            }
        }
    };

    private final BluetoothHidDevice.Callback hidCallback = new BluetoothHidDevice.Callback() {
        @Override
        public void onAppStatusChanged(BluetoothDevice pluggedDevice, boolean isRegistered) {
            registered = isRegistered;
            if (!isRegistered) {
                activeHost = null;
                connecting = false;
                hostName = "";
            } else if (pluggedDevice != null && hostName.isEmpty()) {
                hostName = safeDeviceName(pluggedDevice);
            }
            notifyStatus();
        }

        @SuppressLint("MissingPermission")
        @Override
        public void onConnectionStateChanged(BluetoothDevice device, int state) {
            if (state == BluetoothProfile.STATE_CONNECTED) {
                activeHost = device;
                connecting = false;
                hostName = safeDeviceName(device);
                lastError = "";
                releaseAllInputs();
            } else if (state == BluetoothProfile.STATE_CONNECTING) {
                connecting = true;
                hostName = safeDeviceName(device);
                lastError = "";
            } else if (state == BluetoothProfile.STATE_DISCONNECTED) {
                boolean wasConnecting = connecting;
                String attempted = hostName.isEmpty() ? safeDeviceName(device) : hostName;
                if (activeHost == null || device == null || activeHost.getAddress().equals(device.getAddress())) {
                    activeHost = null;
                    hostName = "";
                }
                connecting = false;
                if (wasConnecting) {
                    lastError = attempted + " rejected the HID gamepad link. Remove this phone from Windows Bluetooth, keep THIS screen open ('Ready • Pick PC'), then pair again once.";
                }
            }
            notifyStatus();
        }

        @SuppressLint("MissingPermission")
        @Override
        public void onGetReport(BluetoothDevice device, byte type, byte id, int bufferSize) {
            if (hidDevice == null || !hasPermissions()) return;
            try {
                if (type == BluetoothHidDevice.REPORT_TYPE_INPUT) {
                    synchronized (reportBuf) {
                        hidDevice.replyReport(device, type, (byte) REPORT_ID, reportBuf);
                    }
                } else {
                    hidDevice.reportError(device, BluetoothHidDevice.ERROR_RSP_UNSUPPORTED_REQ);
                }
            } catch (Throwable ignored) {
            }
        }

        @SuppressLint("MissingPermission")
        @Override
        public void onSetProtocol(BluetoothDevice device, byte protocol) {
            if (hidDevice == null || !hasPermissions()) return;
            try {
                hidDevice.reportError(device, BluetoothHidDevice.ERROR_RSP_SUCCESS);
            } catch (Throwable ignored) {
            }
        }

        @SuppressLint("MissingPermission")
        @Override
        public void onSetReport(BluetoothDevice device, byte type, byte id, byte[] data) {
            if (hidDevice == null || !hasPermissions()) return;
            try {
                hidDevice.reportError(device, BluetoothHidDevice.ERROR_RSP_SUCCESS);
            } catch (Throwable ignored) {
            }
        }
    };

    private void notifyStatus() {
        final String json = getStatusJson();
        activity.runOnUiThread(() -> {
            if (webView == null) return;
            try {
                webView.evaluateJavascript(
                    "(function(){if(window.__onBtGamepadStatus){window.__onBtGamepadStatus(" + json + ");}})()",
                    null
                );
            } catch (Throwable ignored) {
            }
        });
    }

    @SuppressLint("MissingPermission")
    private String safeDeviceName(BluetoothDevice d) {
        if (d == null) return "PC";
        try {
            String n = d.getName();
            if (n != null && !n.trim().isEmpty()) return n.trim();
        } catch (Throwable ignored) {
        }
        return d.getAddress() != null ? d.getAddress() : "PC";
    }

    private static byte clampAxis(int v) {
        if (v < -127) return -127;
        if (v > 127) return 127;
        return (byte) v;
    }

    private static String safeMsg(Throwable t) {
        String m = t.getMessage();
        return (m == null || m.isEmpty()) ? t.getClass().getSimpleName() : m;
    }

    private static String escapeJson(String s) {
        if (s == null) return "";
        StringBuilder out = new StringBuilder(s.length() + 8);
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '\\') out.append("\\\\");
            else if (c == '"') out.append("\\\"");
            else if (c == '\n') out.append("\\n");
            else if (c == '\r') out.append("\\r");
            else if (c < 0x20) out.append(' ');
            else out.append(c);
        }
        return out.toString();
    }
}
