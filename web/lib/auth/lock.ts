/** What the server and the open page both need to know about locking. Nothing secret, because the browser sees it. */
export const AWAY_SECONDS = 30;
/** Set by the page as you leave: the time it locks. Closing the home-screen app locks it at once, so that's written as 0. */
export const AWAY = "away";
/** Set for a minute by logging in, so the page can tell a login from the app being opened again. */
export const OPENED = "opened";
/** Opened from the home screen instead of in a browser tab. */
export const APP = "(display-mode: standalone), (display-mode: minimal-ui)";
const MARK = "longview:open";

export const isAway = (away: string | undefined, now = Date.now()) => away !== undefined && !(Number(away) > now);
export const loginFor = (path: string) => `/login?${new URLSearchParams({ next: path })}`;

/** Runs before anything is drawn. The mark disappears when the home-screen app is closed, so without it the page stays covered and asks for a login. */
export const LAUNCH = `(()=>{const d=document,s=sessionStorage;d.cookie="${AWAY}=;path=/;max-age=0";if(/(^|; )${OPENED}=1/.test(d.cookie)){s.setItem("${MARK}","1");d.cookie="${OPENED}=;path=/;max-age=0"}if((navigator.standalone||matchMedia("${APP}").matches)&&!s.getItem("${MARK}")){d.documentElement.dataset.covered="";location.replace("/login?next="+encodeURIComponent(location.pathname+location.search))}})()`;
