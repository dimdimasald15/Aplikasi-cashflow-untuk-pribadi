/** Warna tiap tema ada di globals.css dengan id yang sama. */
export const THEMES = [
  { id: "terang", name: "Terang" },
  { id: "monokai", name: "Monokai" },
  { id: "night-owl", name: "Night Owl" },
  { id: "everforest", name: "Everforest" },
  { id: "dracula", name: "Dracula" },
  { id: "nord", name: "Nord" },
  { id: "tokyo-night", name: "Tokyo Night" },
  { id: "gruvbox", name: "Gruvbox" },
  { id: "catppuccin", name: "Catppuccin Mocha" },
  { id: "rose-pine", name: "Rosé Pine" },
  { id: "one-dark", name: "One Dark" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export const STORAGE_KEY = "arus-tenang:theme";
export const IDS: readonly string[] = THEMES.map((theme) => theme.id);

/** Dijalankan di <head> sebelum paint pertama agar tidak ada kedip tema. */
export const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem("${STORAGE_KEY}");if(${JSON.stringify(IDS)}.indexOf(t)>-1)document.documentElement.dataset.theme=t}catch(e){}`;

