/**
 * Sizes written in px become rem, so the signed-in app can be made smaller or larger from one place
 * (html.app-size in src/index.css). At the normal 16px root, which the public website uses, nothing changes.
 * Lines of 1 to 3px stay as they are. Write "PX" to keep an exact size.
 */
const inRem = () => {
  const rem = (px) => `${+(px / 16).toFixed(5)}rem`;
  return {
    postcssPlugin: "px-in-rem",
    Declaration(d) {
      if (d.type !== "decl" || d.prop.startsWith("--tw") || /shadow|filter|url\(|outline|border(-(top|right|bottom|left))?(-width)?$/.test(d.prop) || d.value.includes("url(")) return;
      if (d.prop === "font-size") {
        /* Small words never go below 12px, however small the app is set. */
        const m = d.value.match(/^(\d*\.?\d+)(px|rem)$/);
        if (!m) return;
        const px = m[2] === "px" ? +m[1] : m[1] * 16;
        if (px <= 13.5) d.value = `max(${Math.min(px, 12)}PX, ${rem(px)})`;
        else if (m[2] === "px") d.value = rem(px);
        return;
      }
      if (!/\dpx/.test(d.value)) return;
      d.value = d.value.replace(/(-?\d*\.?\d+)px/g, (s, n) => (Math.abs(+n) <= 3 || Math.abs(+n) >= 900 ? s : rem(+n)));
    },
  };
};
inRem.postcss = true;

export default {
  plugins: [(await import("tailwindcss")).default, inRem(), (await import("autoprefixer")).default],
};
