/** Where the chosen theme is kept. Absent or "system" follows the device. */
export const THEME_KEY = "theme";

/** Fired on `window` after the stored choice changes. */
export const THEME_EVENT = "themechange";

export type ThemeChoice = "light" | "dark" | "system";

/**
 * Runs in `<head>` before the first paint. It is the one place that turns the
 * choice into `data-theme="light" | "dark"` on `<html>`, and keeps it current
 * when the device setting or another tab changes.
 */
export const themeScript = `(function(){
var m=matchMedia("(prefers-color-scheme: dark)");
function apply(){
var t;try{t=localStorage.getItem("${THEME_KEY}")}catch(e){}
document.documentElement.dataset.theme=t==="dark"||(t!=="light"&&m.matches)?"dark":"light";
}
apply();
m.addEventListener("change",apply);
addEventListener("storage",apply);
addEventListener("${THEME_EVENT}",apply);
})()`;
