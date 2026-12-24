/**
 * REST client for GRAVITY SHIFT authentication, profile sync, and player records.
 * - On Web: uses HttpOnly server-issued session cookies (never stores tokens or passwords in JS storage).
 * - On Android APK (gravityshift.local WebView): bridges opaque session token to Android MODE_PRIVATE SharedPreferences.
 */
export class AccountClient {
    constructor(baseUrl = '') {
        this.isNativeAndroid = Boolean(
            window.AndroidBridge && typeof window.AndroidBridge.getSessionToken === 'function'
        );
        if (baseUrl) {
            this.baseUrl = baseUrl.replace(/\/$/, '');
        } else if (this.isNativeAndroid && window.location.host === 'gravityshift.local') {
            const raw = (window.AndroidBridge.getServerUrl() || '').trim();
            // Avoid failing on emulator-only loopback when running on a physical phone
            this.baseUrl = raw === 'http://10.0.2.2:8080' ? '' : raw.replace(/\/$/, '');
        } else {
            this.baseUrl = '';
        }

        this.offlineMode = false;
        this.serverAvailable = true;
        this.user = null;
        this.profile = null;
        this.records = [];
        this.sessionExpiredNotice = false;
        this.listeners = new Set();
    }

    _hasRemoteEndpoint() {
        if (this.baseUrl) return true;
        if (this.isNativeAndroid && window.location.host === 'gravityshift.local') {
            return false;
        }
        const host = (window.location.hostname || '').toLowerCase();
        // Static game hosts (itch.io CDN, GitHub Pages, Netlify, etc.) have no /api backend unless user configures one
        if (
            host.endsWith('.itch.zone')
            || host.endsWith('.itch.io')
            || host.endsWith('.github.io')
            || host.endsWith('.netlify.app')
            || host.endsWith('.pages.dev')
            || window.location.protocol === 'file:'
        ) {
            return false;
        }
        return true;
    }

    _loadLocalAccount() {
        try {
            const raw = localStorage.getItem('gs_local_account');
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            return parsed && parsed.user ? parsed : null;
        } catch {
            return null;
        }
    }

    _saveLocalAccount(user, profile = null, records = []) {
        try {
            localStorage.setItem('gs_local_account', JSON.stringify({ user, profile, records }));
        } catch {
            // Ignore
        }
    }

    _clearLocalAccount() {
        try {
            localStorage.removeItem('gs_local_account');
        } catch {
            // Ignore
        }
    }

    signInOffline(displayName = 'Explorer', email = '') {
        const cleanName = String(displayName || 'Explorer').trim().slice(0, 20) || 'Explorer';
        const slug = cleanName.toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'pilot';
        const cleanEmail = String(email || '').trim().toLowerCase() || `${slug}@local.device`;
        const existing = this._loadLocalAccount();
        const user = {
            id: existing?.user?.id || -Math.floor(1000 + Math.random() * 9000),
            username: cleanName,
            email: cleanEmail,
            email_verified: true,
            auth_provider: 'local_offline',
            isOffline: true,
            created_at: existing?.user?.created_at || new Date().toISOString(),
        };
        const profile = existing?.profile || {
            explorerName: cleanName.slice(0, 16),
            suitColor: '#e2e8f0',
            visorFinish: 'CYAN_CHROME',
            trimColor: '#38bdf8',
            settings: {},
        };
        const records = existing?.records || [];
        this._saveLocalAccount(user, profile, records);
        this.offlineMode = true;
        this.user = user;
        this.profile = profile;
        this.records = records;
        this._notify();
        return { authenticated: true, offline: true, user, profile, records };
    }

    setServerUrl(url) {
        const clean = String(url || '').trim().replace(/\/$/, '');
        if (!clean) return;
        this.baseUrl = clean;
        if (this.isNativeAndroid && typeof window.AndroidBridge.setServerUrl === 'function') {
            window.AndroidBridge.setServerUrl(clean);
        }
    }

    getServerUrl() {
        return this.baseUrl || window.location.origin;
    }

    onChange(cb) {
        this.listeners.add(cb);
        return () => this.listeners.delete(cb);
    }

    _notify() {
        for (const cb of this.listeners) {
            try {
                cb({ user: this.user, profile: this.profile, records: this.records });
            } catch {
                // Ignore listener error
            }
        }
    }

    isSignedIn() {
        return Boolean(this.user && this.user.id);
    }

    getAuthHeaders() {
        const headers = {
            'Content-Type': 'application/json',
            'X-Requested-With': 'gravity-shift-client',
        };
        if (this.isNativeAndroid) {
            headers['X-Client-Platform'] = 'android';
            const tok = window.AndroidBridge.getSessionToken();
            if (tok) {
                headers['Authorization'] = `Bearer ${tok}`;
            }
        }
        return headers;
    }

    _persistNativeToken(token) {
        if (this.isNativeAndroid && token) {
            window.AndroidBridge.saveSessionToken(token);
        }
    }

    _clearNativeToken() {
        if (this.isNativeAndroid) {
            window.AndroidBridge.clearSessionToken();
        }
    }

    async _request(path, options = {}) {
        const url = `${this.baseUrl}${path}`;
        let res;
        try {
            res = await fetch(url, {
                credentials: this.baseUrl ? 'include' : 'same-origin',
                headers: {
                    ...this.getAuthHeaders(),
                    ...(options.headers || {}),
                },
                ...options,
            });
        } catch {
            throw new Error(
                this.isNativeAndroid
                    ? `Cannot reach server (${this.baseUrl}). Check Wi-Fi or Server URL in Settings.`
                    : 'Network error reaching authentication server.'
            );
        }

        let data = {};
        try {
            data = await res.json();
        } catch {
            data = {};
        }
        if (!res.ok) {
            if (res.status === 401) {
                this._clearNativeToken();
            }
            const msg = data.detail || data.message || `Request failed (${res.status})`;
            const err = new Error(msg);
            err.status = res.status;
            err.data = data;
            throw err;
        }
        return data;
    }

    async restoreSession() {
        if (!this._hasRemoteEndpoint()) {
            this.serverAvailable = false;
            const local = this._loadLocalAccount();
            if (local) {
                this.offlineMode = true;
                this.user = local.user;
                this.profile = local.profile || null;
                this.records = local.records || [];
                this._notify();
                return { authenticated: true, offline: true, user: this.user, profile: this.profile, records: this.records };
            }
            this.user = null;
            this.profile = null;
            this.records = [];
            this._notify();
            return { authenticated: false, offline: true, user: null };
        }
        try {
            const data = await this._request('/api/auth/me', { method: 'GET' });
            this.serverAvailable = true;
            this.offlineMode = false;
            this.sessionExpiredNotice = Boolean(data.sessionExpired);
            if (data.authenticated && data.user) {
                this.user = data.user;
                this.profile = data.profile || null;
                this.records = data.records || [];
            } else {
                const local = this._loadLocalAccount();
                if (local && !this.sessionExpiredNotice) {
                    this.offlineMode = true;
                    this.user = local.user;
                    this.profile = local.profile || null;
                    this.records = local.records || [];
                } else {
                    this._clearNativeToken();
                    this.user = null;
                    this.profile = null;
                    this.records = [];
                }
            }
            this._notify();
            return data;
        } catch {
            this.serverAvailable = false;
            const local = this._loadLocalAccount();
            if (local) {
                this.offlineMode = true;
                this.user = local.user;
                this.profile = local.profile || null;
                this.records = local.records || [];
                this._notify();
                return { authenticated: true, offline: true, user: this.user, profile: this.profile, records: this.records };
            }
            this.user = null;
            this.profile = null;
            this.records = [];
            this._notify();
            return { authenticated: false, offline: true, user: null };
        }
    }

    async register({ email, username, password }) {
        if (!this._hasRemoteEndpoint()) {
            return this.signInOffline(username || email.split('@')[0], email);
        }
        try {
            const data = await this._request('/api/auth/register', {
                method: 'POST',
                body: JSON.stringify({ email, username, password }),
            });
            this.serverAvailable = true;
            this.offlineMode = false;
            this._persistNativeToken(data.nativeSessionToken);
            this.sessionExpiredNotice = false;
            this.user = data.user || null;
            this.profile = data.profile || null;
            this.records = data.records || [];
            this._notify();
            return data;
        } catch (err) {
            if (err && (!err.status || err.status === 403 || err.status === 404 || err.status === 405)) {
                this.serverAvailable = false;
                return {
                    ...this.signInOffline(username || email.split('@')[0], email),
                    message: 'Saved your pilot profile locally in this browser (no server needed).',
                };
            }
            throw err;
        }
    }

    async login({ identifier, password }) {
        if (!this._hasRemoteEndpoint()) {
            return this.signInOffline(identifier.split('@')[0] || identifier, identifier.includes('@') ? identifier : '');
        }
        try {
            const data = await this._request('/api/auth/login', {
                method: 'POST',
                body: JSON.stringify({ identifier, password }),
            });
            this.serverAvailable = true;
            this.offlineMode = false;
            this._persistNativeToken(data.nativeSessionToken);
            this.sessionExpiredNotice = false;
            this.user = data.user || null;
            this.profile = data.profile || null;
            this.records = data.records || [];
            this._notify();
            return data;
        } catch (err) {
            if (err && (!err.status || err.status === 403 || err.status === 404 || err.status === 405)) {
                this.serverAvailable = false;
                return {
                    ...this.signInOffline(identifier.split('@')[0] || identifier, identifier.includes('@') ? identifier : ''),
                    message: 'Signed in locally in this browser (no server needed).',
                };
            }
            throw err;
        }
    }

    async logout() {
        try {
            if (!this.offlineMode && this._hasRemoteEndpoint()) {
                await this._request('/api/auth/logout', { method: 'POST' });
            }
        } catch {
            // Even if server is unreachable, clear local native token
        } finally {
            this._clearNativeToken();
            this._clearLocalAccount();
            this.offlineMode = false;
            this.user = null;
            this.profile = null;
            this.records = [];
            this._notify();
        }
    }

    async getAuthProviders() {
        if (!this._hasRemoteEndpoint()) {
            return { googleConfigured: false, googleClientId: '', devGoogleEnabled: false, offline: true };
        }
        try {
            return await this._request('/api/auth/providers', { method: 'GET' });
        } catch {
            return { googleConfigured: false, googleClientId: '', devGoogleEnabled: false, offline: true };
        }
    }

    async googleSignIn(payload) {
        if (!this._hasRemoteEndpoint()) {
            const name = payload?.devName || 'GooglePilot';
            const email = payload?.devEmail || 'pilot@local.device';
            return this.signInOffline(name, email);
        }
        const data = await this._request('/api/auth/google', {
            method: 'POST',
            body: JSON.stringify(payload || {}),
        });
        this.serverAvailable = true;
        this.offlineMode = false;
        this._persistNativeToken(data.nativeSessionToken);
        this.sessionExpiredNotice = false;
        this.user = data.user || null;
        this.profile = data.profile || null;
        this.records = data.records || [];
        this._notify();
        return data;
    }

    async deleteAccount() {
        if (this.offlineMode || !this._hasRemoteEndpoint()) {
            this._clearLocalAccount();
            this._clearNativeToken();
            this.offlineMode = false;
            this.user = null;
            this.profile = null;
            this.records = [];
            this._notify();
            return { ok: true, deleted: true, message: 'Local pilot profile deleted from this device.' };
        }
        const data = await this._request('/api/auth/account', { method: 'DELETE' });
        this._clearNativeToken();
        this._clearLocalAccount();
        this.user = null;
        this.profile = null;
        this.records = [];
        this._notify();
        return data;
    }

    async verifyEmail({ email, code }) {
        const data = await this._request('/api/auth/verify-email', {
            method: 'POST',
            body: JSON.stringify({ email, code }),
        });
        if (this.user && data.emailVerified) {
            this.user = { ...this.user, email_verified: true };
            this._notify();
        }
        return data;
    }

    async resendVerification() {
        return this._request('/api/auth/resend-verification', { method: 'POST' });
    }

    async forgotPassword(email) {
        return this._request('/api/auth/forgot-password', {
            method: 'POST',
            body: JSON.stringify({ email }),
        });
    }

    async resetPassword({ email, code, newPassword }) {
        return this._request('/api/auth/reset-password', {
            method: 'POST',
            body: JSON.stringify({ email, code, newPassword }),
        });
    }

    async fetchFullProfile() {
        if (this.offlineMode || !this._hasRemoteEndpoint()) {
            return { user: this.user, profile: this.profile, records: this.records, recentMatches: [] };
        }
        const data = await this._request('/api/profile', { method: 'GET' });
        this.user = data.user || this.user;
        this.profile = data.profile || this.profile;
        this.records = data.records || [];
        this._notify();
        return data;
    }

    async updateProfile(patch) {
        if (!this.isSignedIn()) return null;
        if (this.offlineMode || !this._hasRemoteEndpoint()) {
            this.profile = { ...(this.profile || {}), ...patch };
            this._saveLocalAccount(this.user, this.profile, this.records);
            this._notify();
            return { ok: true, profile: this.profile, records: this.records };
        }
        const data = await this._request('/api/profile', {
            method: 'PUT',
            body: JSON.stringify(patch),
        });
        this.profile = data.profile || this.profile;
        this.records = data.records || this.records;
        this._notify();
        return data;
    }

    async saveRecord({ mode, levelKey, timeMs = null, score = 0, coins = 0 }) {
        if (!this.isSignedIn()) return null;
        if (this.offlineMode || !this._hasRemoteEndpoint()) {
            const idx = this.records.findIndex((r) => r.mode === mode && r.levelKey === levelKey);
            const prev = idx >= 0 ? this.records[idx] : null;
            const next = {
                mode,
                levelKey,
                bestTimeMs: timeMs && timeMs > 0 ? (prev?.bestTimeMs ? Math.min(prev.bestTimeMs, timeMs) : timeMs) : (prev?.bestTimeMs || null),
                bestScore: Math.max(prev?.bestScore || 0, score),
                bestCoins: Math.max(prev?.bestCoins || 0, coins),
                wins: (prev?.wins || 0) + 1,
                matchesPlayed: (prev?.matchesPlayed || 0) + 1,
            };
            if (idx >= 0) this.records[idx] = next;
            else this.records.push(next);
            this._saveLocalAccount(this.user, this.profile, this.records);
            this._notify();
            return { ok: true, records: this.records };
        }
        try {
            const data = await this._request('/api/records', {
                method: 'POST',
                body: JSON.stringify({ mode, levelKey, timeMs, score, coins }),
            });
            this.records = data.records || this.records;
            this._notify();
            return data;
        } catch {
            return null;
        }
    }
}
