/* Emoji fallback.
 * Some devices (e.g. TV browsers) lack emoji fonts, so emoji render as empty
 * boxes. This module detects missing glyphs on a canvas and swaps them for
 * local Twemoji SVG images (emoji/ directory). Plain text is never touched.
 * Force image mode for testing with ?emoji=img
 */
(function () {
    var FORCE = /[?&]emoji=img/.test(location.search);
    var EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2190}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/u;
    var cache = {};
    var cv = null, ctx = null, ndHash = null, ndPix = -1;

    function measure(ch) {
        if (!cv) {
            cv = document.createElement('canvas');
            cv.width = cv.height = 40;
            ctx = cv.getContext('2d', { willReadFrequently: true });
        }
        ctx.clearRect(0, 0, 40, 40);
        ctx.font = '32px sans-serif';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillText(ch, 20, 22);
        var d;
        try { d = ctx.getImageData(0, 0, 40, 40).data; } catch (e) { return null; }
        var pix = 0, h = 0;
        for (var i = 0; i < d.length; i += 4) {
            if (d[i + 3] > 0) {
                pix++;
                h = (h * 31 + d[i] * 3 + d[i + 1] * 7 + d[i + 2] * 11 + d[i + 3]) % 1000000007;
            }
        }
        return { pix: pix, h: h };
    }

    /* true if the device can draw this emoji (or any text) */
    window.emojiOK = function (ch) {
        if (FORCE) return false;
        if (ch in cache) return cache[ch];
        var ok = true;
        try {
            var m = measure(ch);
            if (m !== null) {
                if (ndPix < 0) {
                    var nd = measure('\uFFFF'); /* unassigned: renders as the missing-glyph box */
                    ndHash = nd.h; ndPix = nd.pix;
                }
                ok = m.pix > 0 && !(m.pix === ndPix && m.h === ndHash);
            }
        } catch (e) { ok = true; }
        cache[ch] = ok;
        return ok;
    };

    /* Split a string into grapheme-ish tokens, keeping emoji sequences
     * (ZWJ joins, variation selectors, skin tones, keycaps) together. */
    function tokens(s) {
        var cps = Array.from(s), out = [];
        for (var i = 0; i < cps.length; i++) {
            var t = cps[i];
            while (i + 1 < cps.length) {
                var n = cps[i + 1], cp = n.codePointAt(0);
                if (cp === 0xFE0F || cp === 0x20E3 || (cp >= 0x1F3FB && cp <= 0x1F3FF)) { t += n; i++; continue; }
                if (cp === 0x200D) { t += n; i++; continue; }
                if (t.endsWith('\u200D')) { t += n; i++; continue; }
                break;
            }
            out.push(t);
        }
        return out;
    }

    /* Twemoji asset name: lowercase hex joined with '-', fe0f dropped unless ZWJ present */
    function codepoints(ch) {
        var cps = [];
        Array.from(ch).forEach(function (c) { cps.push(c.codePointAt(0).toString(16)); });
        var s = cps.join('-');
        if (ch.indexOf('\u200D') === -1) s = s.replace(/-fe0f/g, '');
        return s;
    }

    window.faceImg = function (ch) {
        var svg = (typeof EMOJI_SVGS !== 'undefined') && EMOJI_SVGS[codepoints(ch)];
        if (!svg) return document.createTextNode(ch); /* no artwork: keep the raw glyph */
        var span = document.createElement('span');
        span.className = 'emoji-img';
        span.setAttribute('role', 'img');
        span.setAttribute('aria-label', ch);
        span.innerHTML = svg;
        return span;
    };

    /* Put text into e, replacing only the emoji this device cannot draw. */
    window.setFace = function (e, s) {
        s = String(s);
        if (!EMOJI_RE.test(s)) { e.textContent = s; return; }
        e.textContent = '';
        tokens(s).forEach(function (t) {
            if (EMOJI_RE.test(t) && !emojiOK(t)) e.appendChild(window.faceImg(t));
            else e.appendChild(document.createTextNode(t));
        });
    };

    var st = document.createElement('style');
    st.textContent = '.emoji-img,.emoji-img svg{height:1em;width:1em;vertical-align:-0.12em;display:inline-block;pointer-events:none}';
    document.head.appendChild(st);
})();
