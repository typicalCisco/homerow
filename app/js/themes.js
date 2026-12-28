// bg, alt (panels), sub (untyped text), text, main (accent), err. Add your own here.
(function (root) {
  const T = (bg, alt, sub, text, main, err) => ({ bg, alt, sub, text, main, err });
  const THEMES = {
    "serika dark": T("#323437", "#2c2e31", "#646669", "#d1d0c5", "#e2b714", "#ca4754"),
    "serika light": T("#e1e1e3", "#d1d3d8", "#8f9296", "#323437", "#a87f00", "#c4313f"),
    "tokyo night": T("#1a1b26", "#24283b", "#5b6390", "#c0caf5", "#7aa2f7", "#f7768e"),
    "catppuccin mocha": T("#1e1e2e", "#28283d", "#6c7086", "#cdd6f4", "#cba6f7", "#f38ba8"),
    "catppuccin latte": T("#eff1f5", "#dfe3ea", "#8c8fa1", "#4c4f69", "#7a34e0", "#d20f39"),
    gruvbox: T("#282828", "#32302f", "#7c6f64", "#ebdbb2", "#d79921", "#fb4934"),
    nord: T("#2e3440", "#3b4252", "#6b7994", "#eceff4", "#88c0d0", "#d5737d"),
    everforest: T("#2d353b", "#343f44", "#7a8478", "#d3c6aa", "#a7c080", "#e67e80"),
    kanagawa: T("#1f1f28", "#2a2a37", "#6a6978", "#dcd7ba", "#7e9cd8", "#e46876"),
    "rose pine": T("#191724", "#1f1d2e", "#6e6a86", "#e0def4", "#ebbcba", "#eb6f92"),
    dracula: T("#282a36", "#343746", "#6272a4", "#f8f8f2", "#bd93f9", "#ff5555"),
    "matte black": T("#121212", "#1c1c1c", "#5f5f5f", "#dedede", "#e68e0d", "#d35f5f"),
  };

  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => "#" + rgb(a).map((x, i) => Math.round(x + (rgb(b)[i] - x) * k).toString(16).padStart(2, "0")).join("");

  // The launcher writes the current Omarchy theme to data/omarchy.js each time the app starts.
  const o = root.OMARCHY;
  if (o && [o.background, o.foreground, o.accent].every((c) => /^#[0-9a-f]{6}$/i.test(c))) {
    THEMES.omarchy = T(o.background, mix(o.background, o.foreground, 0.07), mix(o.background, o.foreground, 0.42),
      o.foreground, o.accent, /^#[0-9a-f]{6}$/i.test(o.color1) ? o.color1 : "#e05561");
  }

  function applyTheme(name) {
    const t = THEMES[name] ?? THEMES["serika dark"];
    for (const k in t) document.documentElement.style.setProperty("--" + k, t[k]);
    document.documentElement.style.setProperty("--dim", mix(t.sub, t.text, 0.35));
  }
  Object.assign(root, { THEMES, applyTheme });
})(globalThis);
