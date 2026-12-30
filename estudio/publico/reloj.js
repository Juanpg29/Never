// El reloj vive aparte porque Chrome frena los de una pestaña que no se ve.
setInterval(() => postMessage(0), 1000 / 30);
