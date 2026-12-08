/** Shared by the server-rendered sidebar and the client toggle (a 'use client' file can't export plain values to the server). */
export const SIDEBAR_ID = 'dashboard-sidebar';
export const SIDEBAR_KEY = 'sh-sidebar';

/**
 * Runs inside the sidebar before it paints, so a sidebar folded on the last visit doesn't open and then snap shut.
 * Kept in the browser (localStorage), not a cookie: the layout stays static and nothing is sent to the server.
 */
export const SIDEBAR_RESTORE_SCRIPT = `try{if(localStorage.getItem('${SIDEBAR_KEY}')==='collapsed')document.currentScript.parentElement.setAttribute('data-collapsed','')}catch(e){}`;
