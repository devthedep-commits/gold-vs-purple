# Attack frames

`render.js` tekent stilstaande frames (3 per aanval) van de aanvalsscènes, voor het ontwerp-canvas.
Gebruik: maak een kopie van `public/index.html`, zet vlak voor de sluitende `}` van het script
`window.__cs={PIMG,bgCache,floorFrame,csBolt,csDrawBolt,BW,BH,HZ,FLN,SCN};`, open die in Playwright
(viewport 390x844), laad `render.js` en roep `__render(kind, frame)` aan
(kind: bolt, beam, drill, tornado, hole, storm, ice; frame 0–2). Geeft een JPEG-dataURL van 780x1688.
