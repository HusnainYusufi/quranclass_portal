/**
 * Sets data-theme on <html> before first paint, from the saved choice
 * (localStorage "theme": light | dark) or the system setting. While no choice
 * is saved it follows system changes live. Without JavaScript the page is light.
 * See Next.js "Preventing flash before hydration".
 */
const script = `(function(){try{var d=document.documentElement,m=window.matchMedia('(prefers-color-scheme: dark)');function a(){var t=localStorage.getItem('theme');d.setAttribute('data-theme',t==='light'||t==='dark'?t:(m.matches?'dark':'light'))}a();m.addEventListener('change',a);window.addEventListener('storage',function(e){if(e.key==='theme')a()})}catch(e){}})()`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
