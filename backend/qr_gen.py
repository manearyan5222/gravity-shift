"""
Pure-Python ISO/IEC 18004 QR Code (Byte mode, ECC Level M, Versions 1-10) SVG generator.
Produces crisp, scannable QR SVGs without external QR/image dependencies.
"""

# GF(256) with primitive polynomial 0x11D
_GF_EXP = [0] * 512
_GF_LOG = [0] * 256
_x = 1
for _i in range(255):
    _GF_EXP[_i] = _x
    _GF_LOG[_x] = _i
    _x <<= 1
    if _x & 0x100:
        _x ^= 0x11D
for _i in range(255, 512):
    _GF_EXP[_i] = _GF_EXP[_i - 255]


def _gf_mul(a: int, b: int) -> int:
    if a == 0 or b == 0:
        return 0
    return _GF_EXP[_GF_LOG[a] + _GF_LOG[b]]


def _rs_generator(degree: int) -> list[int]:
    poly = [1]
    for i in range(degree):
        # Multiply poly by (x - alpha^i), in GF(256) + == -
        factor = [1, _GF_EXP[i]]
        res = [0] * (len(poly) + 1)
        for p_i, p_v in enumerate(poly):
            for f_i, f_v in enumerate(factor):
                res[p_i + f_i] ^= _gf_mul(p_v, f_v)
        poly = res
    return poly


def _rs_remainder(data: list[int], ec_len: int) -> list[int]:
    gen = _rs_generator(ec_len)
    rem = list(data) + [0] * ec_len
    for i in range(len(data)):
        coef = rem[i]
        if coef != 0:
            for j in range(1, len(gen)):
                rem[i + j] ^= _gf_mul(gen[j], coef)
    return rem[len(data):]


# Version table for ECC Level M:
# (version, total_codewords, ec_per_block, blocks_g1, data_g1, blocks_g2, data_g2)
_VERSION_M_SPECS = [
    (1, 26, 10, 1, 16, 0, 0),
    (2, 44, 16, 1, 28, 0, 0),
    (3, 70, 26, 1, 44, 0, 0),
    (4, 100, 18, 2, 32, 0, 0),
    (5, 134, 24, 2, 43, 0, 0),
    (6, 172, 16, 4, 27, 0, 0),
    (7, 196, 18, 4, 31, 0, 0),
    (8, 242, 22, 2, 38, 2, 39),
    (9, 292, 22, 3, 36, 2, 37),
    (10, 346, 26, 4, 43, 1, 44),
]

_ALIGNMENT_POSITIONS = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50],
}


def _select_version_m(byte_len: int) -> tuple:
    for spec in _VERSION_M_SPECS:
        ver, _, _, b1, d1, b2, d2 = spec
        data_cw = b1 * d1 + b2 * d2
        cc_bits = 8 if ver < 10 else 16
        # Byte mode (4 bits) + cc_bits + data + 4-bit terminator fits inside data_cw * 8 bits
        needed_bits = 4 + cc_bits + byte_len * 8
        if needed_bits <= data_cw * 8:
            return spec
    raise ValueError('Payload too long for QR Version 1-10 (M)')


def _encode_codewords(payload: bytes, spec: tuple) -> list[int]:
    ver, _, ec_len, b1, d1, b2, d2 = spec
    data_cw = b1 * d1 + b2 * d2
    cc_bits = 8 if ver < 10 else 16

    bits: list[int] = []

    def push_bits(val: int, count: int) -> None:
        for shift in range(count - 1, -1, -1):
            bits.append((val >> shift) & 1)

    push_bits(0b0100, 4)  # Byte mode indicator
    push_bits(len(payload), cc_bits)
    for b in payload:
        push_bits(b, 8)

    cap_bits = data_cw * 8
    term_len = min(4, cap_bits - len(bits))
    push_bits(0, term_len)
    while len(bits) % 8 != 0:
        bits.append(0)

    raw_bytes = []
    for i in range(0, len(bits), 8):
        byte = 0
        for j in range(8):
            byte = (byte << 1) | bits[i + j]
        raw_bytes.append(byte)

    pad_cycle = (0xEC, 0x11)
    idx = 0
    while len(raw_bytes) < data_cw:
        raw_bytes.append(pad_cycle[idx % 2])
        idx += 1

    # Split into blocks and interleave data + ECC codewords
    blocks_data: list[list[int]] = []
    blocks_ec: list[list[int]] = []
    offset = 0
    for count, size in ((b1, d1), (b2, d2)):
        for _ in range(count):
            blk = raw_bytes[offset:offset + size]
            offset += size
            blocks_data.append(blk)
            blocks_ec.append(_rs_remainder(blk, ec_len))

    result: list[int] = []
    max_data = max(d1, d2)
    for i in range(max_data):
        for blk in blocks_data:
            if i < len(blk):
                result.append(blk[i])
    for i in range(ec_len):
        for ec in blocks_ec:
            result.append(ec[i])
    return result


def _bch_format_bits(ecc_bits: int, mask_id: int) -> int:
    data = (ecc_bits << 3) | mask_id
    d = data << 10
    gen = 0x537
    for i in range(14, 9, -1):
        if (d >> i) & 1:
            d ^= gen << (i - 10)
    return ((data << 10) | d) ^ 0x5412


def _bch_version_bits(version: int) -> int:
    d = version << 12
    gen = 0x1F25
    for i in range(17, 11, -1):
        if (d >> i) & 1:
            d ^= gen << (i - 12)
    return (version << 12) | d


def _build_base_matrix(version: int) -> tuple[list[list[int | None]], list[list[bool]]]:
    n = 17 + 4 * version
    mat: list[list[int | None]] = [[None] * n for _ in range(n)]
    reserved = [[False] * n for _ in range(n)]

    def set_fn(r: int, c: int, val: int) -> None:
        mat[r][c] = val
        reserved[r][c] = True

    def place_finder(r0: int, c0: int) -> None:
        for dr in range(-1, 8):
            for dc in range(-1, 8):
                r, c = r0 + dr, c0 + dc
                if not (0 <= r < n and 0 <= c < n):
                    continue
                if 0 <= dr <= 6 and 0 <= dc <= 6:
                    on = (
                        dr in (0, 6)
                        or dc in (0, 6)
                        or (2 <= dr <= 4 and 2 <= dc <= 4)
                    )
                    set_fn(r, c, 1 if on else 0)
                else:
                    set_fn(r, c, 0)

    place_finder(0, 0)
    place_finder(0, n - 7)
    place_finder(n - 7, 0)

    # Alignment patterns
    centers = _ALIGNMENT_POSITIONS[version]
    for r_c in centers:
        for c_c in centers:
            if (r_c <= 8 and c_c <= 8) or (r_c <= 8 and c_c >= n - 9) or (r_c >= n - 9 and c_c <= 8):
                continue
            for dr in range(-2, 3):
                for dc in range(-2, 3):
                    on = abs(dr) == 2 or abs(dc) == 2 or (dr == 0 and dc == 0)
                    set_fn(r_c + dr, c_c + dc, 1 if on else 0)

    # Timing strips
    for i in range(8, n - 8):
        val = 1 if i % 2 == 0 else 0
        if not reserved[6][i]:
            set_fn(6, i, val)
        if not reserved[i][6]:
            set_fn(i, 6, val)

    # Dark module
    set_fn(4 * version + 9, 8, 1)

    # Reserve format info cells
    for i in range(9):
        if i != 6:
            reserved[8][i] = True
            reserved[i][8] = True
    for i in range(8):
        reserved[8][n - 1 - i] = True
    for i in range(7):
        reserved[n - 1 - i][8] = True

    # Version info for V7+
    if version >= 7:
        vbits = _bch_version_bits(version)
        for i in range(18):
            bit = (vbits >> i) & 1
            a = i // 3
            b = i % 3
            set_fn(a, n - 11 + b, bit)
            set_fn(n - 11 + b, a, bit)

    return mat, reserved


def _apply_format(mat: list[list[int | None]], n: int, mask_id: int) -> None:
    # ECC Level M uses format bits 0b00; bit 14 is MSB placed at (8, 0) / (n-1, 8)
    f = _bch_format_bits(0b00, mask_id)
    for i in range(6):
        bit = (f >> (14 - i)) & 1
        mat[8][i] = bit
        mat[n - 1 - i][8] = bit
    mat[8][7] = (f >> 8) & 1
    mat[n - 7][8] = (f >> 8) & 1
    mat[8][8] = (f >> 7) & 1
    mat[7][8] = (f >> 6) & 1
    for i in range(6):
        mat[5 - i][8] = (f >> (5 - i)) & 1
    for k in range(8):
        mat[8][n - 8 + k] = (f >> (7 - k)) & 1


def _mask_bit(mask_id: int, r: int, c: int) -> bool:
    if mask_id == 0:
        return (r + c) % 2 == 0
    if mask_id == 1:
        return r % 2 == 0
    if mask_id == 2:
        return c % 3 == 0
    if mask_id == 3:
        return (r + c) % 3 == 0
    if mask_id == 4:
        return (r // 2 + c // 3) % 2 == 0
    if mask_id == 5:
        return ((r * c) % 2 + (r * c) % 3) == 0
    if mask_id == 6:
        return (((r * c) % 2 + (r * c) % 3) % 2) == 0
    return (((r + c) % 2 + (r * c) % 3) % 2) == 0


def _place_data(mat: list[list[int | None]], reserved: list[list[bool]], codewords: list[int], mask_id: int) -> list[list[int]]:
    n = len(mat)
    grid = [[mat[r][c] if mat[r][c] is not None else 0 for c in range(n)] for r in range(n)]
    data_bits = []
    for cw in codewords:
        for shift in range(7, -1, -1):
            data_bits.append((cw >> shift) & 1)

    bit_idx = 0
    upward = True
    col = n - 1
    while col > 0:
        if col == 6:
            col -= 1
        rows = range(n - 1, -1, -1) if upward else range(n)
        for r in rows:
            for dc in (0, -1):
                c = col + dc
                if not reserved[r][c]:
                    bit = data_bits[bit_idx] if bit_idx < len(data_bits) else 0
                    bit_idx += 1
                    if _mask_bit(mask_id, r, c):
                        bit ^= 1
                    grid[r][c] = bit
        col -= 2
        upward = not upward
    _apply_format(grid, n, mask_id)
    return grid


def _penalty_score(grid: list[list[int]]) -> int:
    n = len(grid)
    score = 0
    # Rule 1: consecutive 5+ same-colored modules in rows and cols
    for r in range(n):
        run_c = 1
        run_r = 1
        for c in range(1, n):
            if grid[r][c] == grid[r][c - 1]:
                run_r += 1
                if run_r == 5:
                    score += 3
                elif run_r > 5:
                    score += 1
            else:
                run_r = 1
            if grid[c][r] == grid[c - 1][r]:
                run_c += 1
                if run_c == 5:
                    score += 3
                elif run_c > 5:
                    score += 1
            else:
                run_c = 1
    # Rule 2: 2x2 blocks
    for r in range(n - 1):
        for c in range(n - 1):
            v = grid[r][c]
            if v == grid[r][c + 1] == grid[r + 1][c] == grid[r + 1][c + 1]:
                score += 3
    return score


def generate_qr_matrix(text: str) -> list[list[int]]:
    payload = text.encode('utf-8')
    spec = _select_version_m(len(payload))
    ver = spec[0]
    codewords = _encode_codewords(payload, spec)
    base, reserved = _build_base_matrix(ver)

    best_grid = None
    best_score = 10**9
    for mask_id in range(8):
        cand = _place_data(base, reserved, codewords, mask_id)
        sc = _penalty_score(cand)
        if sc < best_score:
            best_score = sc
            best_grid = cand
    return best_grid


def render_qr_svg(text: str, module_px: int = 6, border: int = 4) -> str:
    grid = generate_qr_matrix(text)
    n = len(grid)
    total = (n + 2 * border) * module_px
    paths: list[str] = []
    for r in range(n):
        c = 0
        while c < n:
            if grid[r][c]:
                start = c
                while c < n and grid[r][c]:
                    c += 1
                x = (start + border) * module_px
                y = (r + border) * module_px
                w = (c - start) * module_px
                paths.append(f'M{x},{y}h{w}v{module_px}h{-w}z')
            else:
                c += 1
    d = ''.join(paths)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total} {total}" '
        f'width="100%" height="100%" shape-rendering="crispEdges" role="img" aria-label="Phone Controller Pairing QR Code">'
        f'<rect width="{total}" height="{total}" fill="#ffffff"/>'
        f'<path d="{d}" fill="#030712"/>'
        f'</svg>'
    )
