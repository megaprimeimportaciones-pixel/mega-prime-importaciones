// Disposición pública: contacto con QR en Experiencia, calculadora para clientes y orden de los apartados del CMS.
(()=>{
 if(new URLSearchParams(location.search).get('tool')==='calculator')return;
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const config=()=>window.MPI_CMS_ACTIVE||window.MPI_CMS_DEFAULTS||{};
 const style=make('style');style.textContent=`#calculadora[hidden]{display:none!important}#experiencia .feature-grid{grid-template-columns:repeat(auto-fit,minmax(250px,1fr));align-items:stretch}#experiencia #contacto{margin:0;padding:22px;border:1px solid #33474f;border-radius:14px;background:#14242c;min-width:0}#experiencia #contacto h2{font-size:22px;line-height:1.2;margin:0 0 16px}#experiencia #contacto .mp-cards{display:flex;flex-direction:column;gap:10px}#experiencia #contacto .mp-card{padding:12px;font-size:13px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px}#experiencia #contacto .mp-contact-qr{display:block;width:160px;height:160px;max-width:100%;padding:8px;border-radius:8px;background:white}#experiencia #contacto>a{font-size:12px;overflow-wrap:anywhere;display:block;margin-top:10px}#calculadora .mp-public-calc-card{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:26px;border:1px solid #a78a3c;border-radius:16px;background:#14242c}#calculadora h2{margin:0 0 12px}#calculadora .mp-public-calc-buttons{display:flex;flex-wrap:wrap;gap:12px;margin-top:16px}#calculadora p{max-width:760px;line-height:1.5}#calculadora .mp-public-calc-note{font-size:12px;color:#b8c7cf}@media(max-width:650px){#calculadora .mp-public-calc-card{display:block;padding:18px}}`;
 style.textContent+=`
/* Tres pasos visibles, del mismo ancho y altura, con acciones alineadas. */
#experiencia .feature-grid{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:16px!important;align-items:stretch!important;width:100%!important}
#experiencia .feature-card{display:flex!important;flex-direction:column!important;align-items:flex-start!important;min-width:0!important;min-height:190px!important;height:100%!important;padding:18px 20px!important;box-sizing:border-box!important}
#experiencia .feature-card .symbol{font-size:24px!important;line-height:1!important;margin-bottom:2px!important}
#experiencia .feature-card h3{font-size:16px!important;line-height:1.25!important;margin:8px 0!important}
#experiencia .feature-card p{font-size:13px!important;line-height:1.45!important;margin:0 0 14px!important;flex:1 1 auto!important}
#experiencia .feature-card .outline,#experiencia .feature-card .btn{margin-top:auto!important;align-self:flex-start!important}
@media(max-width:820px){#experiencia .feature-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
@media(max-width:560px){#experiencia .feature-grid{grid-template-columns:1fr!important}#experiencia .feature-card{min-height:0!important}}
/* Acceso comercial único: el contacto general se conserva en el CMS, pero no se repite como tarjeta/QR. */
#experiencia #contacto,#mp-integrations #contacto{display:none!important}
#experiencia .feature-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:14px!important}
#experiencia .feature-card{min-width:0}
@media(max-width:820px){#experiencia .feature-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
@media(max-width:560px){#experiencia .feature-grid{grid-template-columns:1fr!important}}
/* Mini mapa compacto junto a la dirección, manteniendo la altura del pie */
/* Reorganización de la columna de ubicación: mapa arriba, dirección debajo y datos en dos bloques */
/* Distribución final en dos columnas: ubicación/cómo llegar arriba; mapa-dirección/horarios debajo */
footer.corp-footer .mpi-location-reference{display:grid!important;grid-template-columns:minmax(0,1.08fr) minmax(0,.92fr)!important;gap:9px 12px!important;margin:0!important}
footer.corp-footer .mpi-location-top-row,footer.corp-footer .mpi-location-body-row{display:grid!important;grid-template-columns:inherit!important;grid-column:1/-1!important;gap:12px!important;align-items:start!important;min-width:0!important}
footer.corp-footer .mpi-location-top-row{grid-row:1!important}
footer.corp-footer .mpi-location-body-row{grid-row:2!important}
footer.corp-footer .mpi-location-heading{grid-column:1!important;grid-row:1!important;margin:0!important}
footer.corp-footer .mpi-location-top-row>.mpi-location-lower>div,
footer.corp-footer .mpi-location-top-row>div:nth-child(2){grid-column:2!important;grid-row:1!important;min-width:0!important}
footer.corp-footer .mpi-location-map-address{grid-column:1!important;grid-row:1!important;display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:6px!important;min-width:0!important}
footer.corp-footer .mpi-location-mini-map{width:100%!important;max-width:140px!important;height:82px!important;flex:none!important}
footer.corp-footer .mpi-location-address{width:100%!important;max-width:none!important;margin:0!important;font-size:10px!important;line-height:1.3!important;overflow-wrap:anywhere!important}
footer.corp-footer .mpi-location-body-row>.mpi-location-lower,
footer.corp-footer .mpi-location-body-row>div:nth-child(2){grid-column:2!important;grid-row:1!important;min-width:0!important}
footer.corp-footer .mpi-location-body-row .mpi-location-subtitle{margin:0 0 4px!important}
footer.corp-footer .mpi-location-hours{font-size:10px!important;line-height:1.3!important}
footer.corp-footer .mpi-location-arrival{font-size:10px!important;line-height:1.3!important}
@media(max-width:600px){footer.corp-footer .mpi-location-reference{grid-template-columns:minmax(0,1.08fr) minmax(0,.92fr)!important;gap:8px!important}footer.corp-footer .mpi-location-top-row,footer.corp-footer .mpi-location-body-row{gap:8px!important}footer.corp-footer .mpi-location-mini-map{max-width:125px!important;height:76px!important}}

footer.corp-footer .mpi-location-address-row{display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:7px!important;margin:0 0 8px!important}
footer.corp-footer .mpi-location-mini-map{width:140px!important;height:82px!important;max-width:100%!important;flex:none!important}
footer.corp-footer .mpi-location-address{width:100%!important;max-width:100%!important;margin:0!important;font-size:10px!important;line-height:1.35!important;overflow-wrap:anywhere}
footer.corp-footer .mpi-location-lower{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:12px!important;margin-top:7px!important}
footer.corp-footer .mpi-location-hours,footer.corp-footer .mpi-location-arrival{font-size:10px!important;line-height:1.3!important;white-space:pre-line!important}
@media(max-width:600px){footer.corp-footer .mpi-location-mini-map{width:132px!important;height:78px!important}footer.corp-footer .mpi-location-lower{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:9px!important}}

footer.corp-footer .mpi-location-address-row{display:grid;grid-template-columns:112px minmax(0,1fr);gap:9px;align-items:start;margin:0 0 7px}
footer.corp-footer .mpi-location-mini-map{display:block;width:112px;height:76px;border:1px solid rgba(220,174,52,.5);border-radius:9px;overflow:hidden;background:#e9e5d9}
footer.corp-footer .mpi-location-mini-map iframe{display:block;width:100%;height:100%;border:0}
footer.corp-footer .mpi-location-address{margin:0!important;font-size:10px;line-height:1.35}
@media(max-width:600px){footer.corp-footer .mpi-location-address-row{grid-template-columns:96px minmax(0,1fr);gap:8px}footer.corp-footer .mpi-location-mini-map{width:96px;height:70px}}
`;
 style.textContent+=`
/* Altura compacta: espacio y tipografía reducidos, sin cortar textos ni opiniones. */
#resenas.reviews-section{padding:14px 0 12px!important}#resenas .reviews-eyebrow{font-size:9px}#resenas h2{font-size:clamp(21px,2vw,27px);line-height:1.1;margin:4px 0}#resenas .reviews-heading{gap:8px}#resenas .reviews-heading p{font-size:12px;line-height:1.3;margin:3px 0;max-width:760px}#resenas .reviews-grid{gap:10px;margin:10px 0 7px}#resenas .review-card{min-height:0!important;padding:10px 12px!important}#resenas .review-stars{font-size:13px;line-height:1}#resenas .review-card h3{font-size:13px;line-height:1.2;margin:6px 0 4px}#resenas .review-card p,#resenas .review-card blockquote{font-size:12px;line-height:1.3;margin:4px 0}#resenas .review-person{padding-top:6px;font-size:11px}#resenas .reviews-disclaimer{font-size:10px;line-height:1.25}#resenas .reviews-actions .btn{font-size:11px;padding:8px 12px}
footer.corp-footer{padding-top:8px!important}footer.corp-footer .corp-columns{padding-top:10px!important;padding-bottom:10px!important;gap:16px!important;grid-template-columns:minmax(240px,1.2fr) repeat(3,minmax(0,1fr))!important}footer.corp-footer .corp-heading{font-size:11px;line-height:1.2;margin:0 0 6px}footer.corp-footer .corp-body,footer.corp-footer .corp-list{font-size:11px;line-height:1.25;margin-bottom:4px}footer.corp-footer .corp-list{gap:4px}footer.corp-footer .corp-muted,footer.corp-footer .corp-pending{font-size:10px;line-height:1.25;margin:3px 0}footer.corp-footer .corp-tag{font-size:9px;padding:3px 5px;margin:3px 0}footer.corp-footer .corp-contact button{font-size:10px;padding:4px 7px;margin-top:3px}footer.corp-footer .corp-footnote{font-size:10px;padding:6px 0;gap:8px}footer.corp-footer .corp-legal-note{font-size:9px;padding-bottom:6px}footer.corp-footer .mpi-footer-brand{min-height:0;margin-bottom:5px}footer.corp-footer .mpi-footer-emblem{width:40px;height:40px}footer.corp-footer .mpi-footer-wordmark{display:none!important}footer.corp-footer .mpi-footer-lockup{gap:7px;flex-wrap:nowrap}footer.corp-footer .mp-footer-name{font-size:clamp(13px,1.35vw,19px)!important;white-space:nowrap!important;line-height:1.1!important;font-weight:800;letter-spacing:0!important}#mision-vision.mp-section{padding:20px 22px;max-width:1240px}#mision-vision h2{font-size:24px;margin:6px 0 12px}#mision-vision .mp-mission-vision article{padding:14px}#mision-vision .mp-mission-vision p{font-size:13px;line-height:1.45}
@media(max-width:1050px){footer.corp-footer .corp-columns{grid-template-columns:repeat(2,minmax(0,1fr))!important}}@media(max-width:600px){footer.corp-footer .corp-columns{grid-template-columns:1fr!important;gap:14px!important}footer.corp-footer .mp-footer-name{font-size:clamp(12px,4vw,18px)!important}#resenas .reviews-grid{grid-template-columns:1fr}#mision-vision h2{font-size:22px}}`;
 style.textContent+=`
#experiencia{padding-top:24px;padding-bottom:24px}#experiencia .feature-grid{gap:14px}#experiencia .feature-card{padding:14px 16px;min-height:0}#experiencia .feature-card .symbol{font-size:20px;line-height:1}#experiencia .feature-card h3{font-size:14px;line-height:1.2;margin:6px 0}#experiencia .feature-card p{font-size:12px;line-height:1.4;margin:7px 0 10px}#experiencia .feature-card .outline{font-size:11px;padding:8px 12px}#experiencia #contacto{padding:12px 14px}#experiencia #contacto h2{font-size:17px;line-height:1.2;margin:0 0 7px}#experiencia #contacto .mp-card{display:grid;grid-template-columns:minmax(0,1fr) 96px;align-items:center;gap:10px;padding:7px 9px;text-align:left;font-size:11px}#experiencia #contacto .mp-contact-qr{width:96px;height:96px;padding:4px;margin:0;grid-column:2;grid-row:1}#experiencia #contacto>a{font-size:10px;margin-top:5px}#experiencia #contacto .mp-cards{gap:7px}@media(max-width:600px){#experiencia .feature-card{padding:14px}#experiencia #contacto .mp-card{grid-template-columns:minmax(0,1fr) 108px}#experiencia #contacto .mp-contact-qr{width:108px;height:108px}}`;

/* MPI footer/reviews approved reference layout · isolated visual enhancement */
style.textContent+=`
#resenas.reviews-section{background:#f7f6f2!important;color:#101820!important;padding:30px 0 24px!important}
#resenas .reviews-eyebrow{display:block;color:#b88718!important;font-size:10px!important;font-weight:900;letter-spacing:1.7px!important}
#resenas h2{font-size:clamp(23px,2.6vw,32px)!important;line-height:1.14!important;margin:5px 0 6px!important;color:#101820!important}
#resenas .reviews-heading{display:flex;align-items:center;justify-content:space-between;gap:16px}
#resenas .reviews-heading p{font-size:13px!important;line-height:1.4!important;color:#4d5961!important;margin:4px 0 0!important;max-width:760px}
#resenas .reviews-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:14px!important;margin:15px 0 10px!important}
#resenas .review-card{position:relative;display:grid;grid-template-columns:42px minmax(0,1fr);column-gap:12px;align-content:center;min-height:84px!important;padding:14px 16px!important;border:1px solid #e8dfcc!important;border-radius:10px!important;background:#fffdfa!important;box-shadow:0 3px 12px rgba(16,24,32,.06)!important}
#resenas .review-card:before{content:none!important}#resenas .review-card{grid-template-columns:42px minmax(0,1fr)!important;column-gap:12px!important}#resenas .mpi-review-bubble{grid-column:1;grid-row:1/4;display:flex;align-items:center;justify-content:center;border-right:1px solid #ead7a9;padding-right:10px}#resenas .mpi-review-bubble svg{width:25px;height:25px;stroke:#d99e16;fill:none;stroke-width:1.8}
#resenas .review-stars{grid-column:2;color:#d99e16!important;font-size:13px!important;margin:0 0 3px!important}
#resenas .review-card h3{grid-column:2;color:#17212a!important;font-size:13px!important;line-height:1.25!important;margin:0 0 3px!important}
#resenas .review-card p,#resenas .review-card blockquote{grid-column:2;color:#46515a!important;font-size:12px!important;line-height:1.35!important;margin:0!important}
#resenas .review-placeholder{border-style:solid!important;background:#fffdfa!important}
#resenas .reviews-actions .btn{font-size:11px!important;padding:9px 13px!important;white-space:nowrap}
footer.corp-footer{background:linear-gradient(180deg,#071722 0%,#02080d 100%)!important;border-top:4px solid #d9ad4b!important;padding-top:0!important}
footer.corp-footer .corp-columns{border-top:0!important;grid-template-columns:minmax(210px,1.2fr) repeat(3,minmax(0,1fr))!important;gap:clamp(14px,2vw,30px)!important;padding:22px 0 20px!important}
footer.corp-footer .corp-columns>div{min-width:0}
footer.corp-footer .corp-columns>div+div{border-left:1px solid rgba(221,174,57,.65);padding-left:clamp(12px,2vw,28px)}
footer.corp-footer .corp-heading{font-size:12px!important;letter-spacing:.45px!important;margin:0 0 9px!important;color:#fff!important}
footer.corp-footer .corp-body,footer.corp-footer .corp-list{font-size:12px!important;line-height:1.45!important}
footer.corp-footer .corp-list{gap:6px!important}
footer.corp-footer .corp-muted,footer.corp-footer .corp-pending{font-size:11px!important;line-height:1.4!important}
footer.corp-footer .mpi-footer-brand{margin-bottom:9px!important}
footer.corp-footer .mp-footer-name{font-size:clamp(14px,1.5vw,20px)!important;white-space:normal!important}
footer.corp-footer .mpi-footer-emblem{width:48px!important;height:48px!important}
footer.corp-footer .mpi-footer-wordmark{display:block!important}
footer.corp-footer .mpi-footer-lockup{gap:9px!important;flex-wrap:wrap!important}
footer.corp-footer .mpi-footer-map-icon{display:flex;align-items:center;gap:10px;margin:0 0 10px;padding:7px 9px;border:1px solid rgba(226,184,83,.35);border-radius:8px;background:rgba(255,255,255,.035);max-width:230px}
footer.corp-footer .mpi-footer-map-icon svg{width:48px;height:38px;flex:none}
footer.corp-footer .mpi-footer-map-icon span{font-size:10px;line-height:1.25;color:#d8e0e4}
@media(max-width:900px){footer.corp-footer .corp-columns{grid-template-columns:repeat(2,minmax(0,1fr))!important}footer.corp-footer .corp-columns>div:nth-child(3){border-left:0;padding-left:0}}
@media(max-width:600px){#resenas.reviews-section{padding:23px 0 18px!important}#resenas .reviews-heading{align-items:flex-start;flex-direction:column}#resenas .reviews-grid{grid-template-columns:1fr!important;gap:9px!important}#resenas .review-card{min-height:72px!important}footer.corp-footer .corp-columns{grid-template-columns:1fr!important;gap:13px!important;padding:17px 0!important}footer.corp-footer .corp-columns>div+div{border-left:0;border-top:1px solid rgba(221,174,57,.45);padding:13px 0 0!important}footer.corp-footer .mpi-footer-map-icon{max-width:100%}}
`;

/* Footer exact reference layout: reviews above, one compact four-column footer. */
style.textContent+=`
/* The separate social/map strip is intentionally folded into the corporate footer. */
footer.corp-footer .social-zone{display:none!important;height:0!important;margin:0!important;padding:0!important;overflow:hidden!important}
footer.corp-footer{position:relative!important;background:#020a10!important;border-top:4px solid #d9ad4b!important;padding:0!important;color:#d6dde1!important}footer.corp-footer:before{content:'';position:absolute;left:0;top:-4px;width:34px;height:28px;background:#d9ad4b;clip-path:polygon(0 0,100% 0,0 100%);z-index:1}
footer.corp-footer>.wrap{max-width:none!important;width:100%!important;padding:0 clamp(22px,3.4vw,50px)!important}
footer.corp-footer .corp-columns{display:grid!important;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr) minmax(0,1.08fr) minmax(0,1.05fr)!important;gap:0!important;border:0!important;padding:18px 0 14px!important}
footer.corp-footer .corp-columns>div{min-width:0!important;padding:0 20px!important}
footer.corp-footer .corp-columns>div:first-child{padding-left:0!important}
footer.corp-footer .corp-columns>div+div{border-left:1px solid rgba(220,174,52,.58)!important}
footer.corp-footer .corp-heading{font-size:11px!important;line-height:1.25!important;letter-spacing:.35px!important;color:#fff!important;margin:0 0 8px!important}
footer.corp-footer .corp-body{font-size:11px!important;line-height:1.38!important;color:#cbd3d7!important;margin:0 0 7px!important}
footer.corp-footer .corp-list{display:grid!important;gap:5px!important;font-size:11px!important;line-height:1.32!important;color:#d0d7da!important}
footer.corp-footer .corp-list li{margin:0!important;padding:0!important}
footer.corp-footer .corp-list a{color:#d0d7da!important;text-decoration:none!important}
footer.corp-footer .corp-list a:before{content:'✓';color:#e8b431;font-weight:900;margin-right:6px}
footer.corp-footer .corp-tag{font-size:9px!important;line-height:1.2!important;padding:5px 7px!important;margin:4px 0 6px!important;border-radius:4px!important;background:#e8b431!important;color:#111!important}
footer.corp-footer .corp-muted,footer.corp-footer .corp-pending{font-size:10px!important;line-height:1.3!important;margin:4px 0!important}
footer.corp-footer .corp-pending{color:#e8b431!important;font-weight:700!important}
footer.corp-footer .mpi-footer-lockup{display:flex!important;align-items:center!important;gap:0!important;text-decoration:none!important;margin:0 0 7px!important}
footer.corp-footer .mpi-footer-emblem,footer.corp-footer .mpi-footer-wordmark{display:none!important}
footer.corp-footer .mp-footer-name{display:inline-block!important;color:#f6f7f7!important;font-size:16px!important;font-weight:850!important;line-height:1.15!important;white-space:normal!important;letter-spacing:0!important}
footer.corp-footer .corp-columns>div:first-child .corp-body:nth-of-type(2),
footer.corp-footer .corp-columns>div:first-child .corp-muted{display:none!important}
footer.corp-footer .mpi-footer-social-links{display:flex;align-items:center;gap:13px;margin-top:9px}
footer.corp-footer .mpi-footer-social-links a{display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:10px;background:#dca62a;color:#061019;text-decoration:none}
footer.corp-footer .mpi-footer-social-links svg{width:19px;height:19px;fill:currentColor}
footer.corp-footer .mpi-footer-social-links a span{font-size:0}
footer.corp-footer .mpi-location-heading{display:flex;align-items:center;gap:7px}
footer.corp-footer .mpi-location-heading svg{width:15px;height:18px;flex:none;fill:#e7b331}
footer.corp-footer .mpi-location-address{font-size:10px;line-height:1.35;color:#d0d7da;margin:0 0 7px}
footer.corp-footer .mpi-location-lower{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:6px}
footer.corp-footer .mpi-location-subtitle{display:flex;align-items:center;gap:6px;color:#fff;font-weight:800;font-size:10px;margin:0 0 3px}
footer.corp-footer .mpi-location-subtitle svg{width:13px;height:13px;stroke:#e7b331;fill:none;stroke-width:2}
footer.corp-footer .mpi-location-hours,footer.corp-footer .mpi-location-arrival{font-size:10px;line-height:1.3;color:#d0d7da;white-space:pre-line}
footer.corp-footer .corp-columns>div:nth-child(3) .corp-list{display:none!important}
footer.corp-footer .corp-columns>div:nth-child(4) .corp-list li{position:relative;padding-left:13px!important}
footer.corp-footer .corp-columns>div:nth-child(4) .corp-list a:before{display:none}
footer.corp-footer .corp-columns>div:nth-child(4) .corp-list li:before{content:'✓';position:absolute;left:0;top:0;color:#e8b431;font-weight:900}
footer.corp-footer .corp-footnote{border-top:1px solid #28323a;padding:7px 0 8px!important;margin:0!important;font-size:9px!important;line-height:1.2!important;color:#9ba8ae!important}
@media(max-width:900px){footer.corp-footer .corp-columns{grid-template-columns:repeat(2,minmax(0,1fr))!important;row-gap:14px!important}footer.corp-footer .corp-columns>div:nth-child(3){border-left:0!important;padding-left:0!important}footer.corp-footer .corp-columns>div:nth-child(2){border-left:1px solid rgba(220,174,52,.58)!important}}
@media(max-width:600px){footer.corp-footer>.wrap{padding:0 18px!important}footer.corp-footer .corp-columns{grid-template-columns:1fr!important;gap:12px!important;padding:15px 0 10px!important}footer.corp-footer .corp-columns>div{padding:0!important;border-left:0!important}footer.corp-footer .corp-columns>div+div{border-left:0!important;border-top:1px solid rgba(220,174,52,.45)!important;padding-top:11px!important}footer.corp-footer .mpi-location-lower{grid-template-columns:1fr 1fr}footer.corp-footer .corp-footnote{display:flex!important;gap:10px;flex-wrap:wrap}}
`;
 style.textContent+=`
/* Footer compacto: optimizar altura sin retirar contenido ni cambiar columnas */
footer.corp-footer .corp-columns{padding:11px 0 9px!important}
footer.corp-footer .corp-columns>div{padding-top:0!important;padding-bottom:0!important}
footer.corp-footer .corp-heading{font-size:10px!important;line-height:1.15!important;margin:0 0 5px!important}
footer.corp-footer .corp-body{font-size:10px!important;line-height:1.25!important;margin:0 0 4px!important}
footer.corp-footer .corp-list{font-size:10px!important;line-height:1.2!important;gap:3px!important}
footer.corp-footer .corp-list li{line-height:1.2!important}
footer.corp-footer .corp-tag{font-size:8px!important;padding:4px 6px!important;margin:2px auto 4px!important}
footer.corp-footer .mpi-footer-social-heading{font-size:10px!important;line-height:1.1!important;margin:6px auto 4px!important}
footer.corp-footer .mpi-footer-social-links{gap:9px!important}
footer.corp-footer .mpi-footer-social-links a{width:30px!important;height:30px!important;border-radius:9px!important}
footer.corp-footer .mpi-footer-social-links svg{width:16px!important;height:16px!important}
footer.corp-footer .mpi-footer-brand{margin-bottom:4px!important}
footer.corp-footer .mpi-footer-lockup{margin-bottom:4px!important}
footer.corp-footer .mp-footer-name{font-size:15px!important;line-height:1.1!important}
footer.corp-footer .mpi-location-reference{gap:5px 9px!important}
footer.corp-footer .mpi-location-top-row,footer.corp-footer .mpi-location-body-row{gap:8px!important}
footer.corp-footer .mpi-location-mini-map{max-width:120px!important;height:68px!important}
footer.corp-footer .mpi-location-address{font-size:9px!important;line-height:1.2!important}
footer.corp-footer .mpi-location-subtitle{font-size:9px!important;margin:0 0 2px!important}
footer.corp-footer .mpi-location-hours,footer.corp-footer .mpi-location-arrival{font-size:9px!important;line-height:1.2!important}
footer.corp-footer .corp-pending,footer.corp-footer .corp-muted{font-size:9px!important;line-height:1.2!important;margin:2px 0!important}
footer.corp-footer .corp-footnote{padding:5px 0 6px!important;font-size:8px!important;line-height:1.15!important}
@media(max-width:900px){footer.corp-footer .corp-columns{row-gap:10px!important}}
@media(max-width:600px){footer.corp-footer .corp-columns{gap:9px!important;padding:10px 0 7px!important}footer.corp-footer .corp-columns>div+div{padding-top:8px!important}footer.corp-footer .mpi-location-mini-map{max-width:112px!important;height:64px!important}footer.corp-footer .corp-heading{margin-bottom:4px!important}}
`;
 style.textContent+=`
 /* MPI-FOOTER-COMPACT-DESKTOP-v2: reducir la altura total hacia la altura del mapa. */
 @media(min-width:901px){
  footer.corp-footer{padding:0!important}
  footer.corp-footer>.wrap{padding-left:clamp(14px,1.8vw,26px)!important;padding-right:clamp(14px,1.8vw,26px)!important}
  footer.corp-footer .corp-columns{grid-template-columns:minmax(0,1.12fr) minmax(0,1fr) minmax(0,1.12fr) minmax(0,1.08fr)!important;gap:0!important;padding:5px 0 4px!important;align-items:start!important}
  footer.corp-footer .corp-columns>div{padding:0 9px!important;min-width:0!important}
  footer.corp-footer .corp-columns>div:first-child{padding-left:0!important}
  footer.corp-footer .corp-columns>div+div{border-left:1px solid rgba(220,174,52,.4)!important}
  footer.corp-footer .corp-heading{font-size:8.5px!important;line-height:1.08!important;margin:0 0 3px!important;letter-spacing:.2px!important}
  footer.corp-footer .corp-body{font-size:8.5px!important;line-height:1.12!important;margin:0 0 2px!important}
  footer.corp-footer .corp-list{font-size:8.5px!important;line-height:1.1!important;gap:2px!important}
  footer.corp-footer .corp-list li{line-height:1.1!important}
  footer.corp-footer .corp-list a:before{margin-right:3px!important}
  footer.corp-footer .corp-pending,footer.corp-footer .corp-muted{font-size:8px!important;line-height:1.1!important;margin:2px 0!important}
  footer.corp-footer .corp-tag{font-size:7px!important;line-height:1.05!important;padding:3px 5px!important;margin:2px auto 2px!important}
  footer.corp-footer .mpi-footer-brand{margin:0 0 2px!important;min-height:0!important}
  footer.corp-footer .mpi-footer-lockup{margin:0 0 2px!important;gap:4px!important}
  footer.corp-footer .mpi-footer-emblem{width:27px!important;height:27px!important}
  footer.corp-footer .mp-footer-name{font-size:12px!important;line-height:1.04!important}
  footer.corp-footer .corp-columns>div:first-child .corp-body{max-width:240px!important}
  footer.corp-footer .mpi-footer-social-heading{width:auto!important;font-size:8px!important;line-height:1.05!important;letter-spacing:.35px!important;margin:0!important;text-align:left!important}
  footer.corp-footer .mpi-footer-social-links{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;justify-content:flex-start!important;gap:5px!important;margin:0!important;width:auto!important}
  footer.corp-footer .mpi-footer-social-links a{width:23px!important;height:23px!important;min-width:23px!important;border-radius:6px!important}
  footer.corp-footer .mpi-footer-social-links svg{width:12px!important;height:12px!important}
  footer.corp-footer .mpi-footer-social-heading+ .mpi-footer-social-links{display:inline-flex!important}
  footer.corp-footer .corp-columns>div:first-child{align-items:flex-start!important;text-align:left!important}
  footer.corp-footer .mpi-footer-social-heading{display:inline-block!important;vertical-align:middle!important;margin-right:5px!important}
  footer.corp-footer .mpi-footer-social-links{display:inline-flex!important;vertical-align:middle!important}
  footer.corp-footer .mpi-location-reference{display:grid!important;grid-template-columns:82px minmax(0,1fr)!important;gap:0 6px!important;align-items:start!important}
  footer.corp-footer .mpi-location-left{grid-column:1!important;grid-row:1!important;min-width:0!important}
  footer.corp-footer .mpi-location-right{grid-column:2!important;grid-row:1!important;gap:3px!important;min-width:0!important}
  footer.corp-footer .mpi-location-map-address{display:block!important;width:100%!important}
  footer.corp-footer .mpi-location-map-address>.mpi-location-mini-map{width:82px!important;max-width:82px!important;height:56px!important;min-height:56px!important;max-height:56px!important;margin:0!important;border-radius:5px!important}
  footer.corp-footer .mpi-location-address{font-size:8px!important;line-height:1.1!important;margin:0 0 2px!important}
  footer.corp-footer .mpi-location-subtitle{font-size:8px!important;line-height:1.05!important;margin:0 0 1px!important;gap:3px!important}
  footer.corp-footer .mpi-location-subtitle svg{width:9px!important;height:9px!important}
  footer.corp-footer .mpi-location-hours,footer.corp-footer .mpi-location-arrival{font-size:8px!important;line-height:1.08!important}
  footer.corp-footer .corp-footnote{padding:3px 0 3px!important;font-size:7px!important;line-height:1.05!important}
 }
 @media(min-width:901px) and (max-width:1200px){
  footer.corp-footer .corp-columns>div{padding-left:6px!important;padding-right:6px!important}
  footer.corp-footer .mpi-location-reference{grid-template-columns:68px minmax(0,1fr)!important;gap:0 5px!important}
  footer.corp-footer .mpi-location-map-address>.mpi-location-mini-map{width:68px!important;max-width:68px!important;height:52px!important;min-height:52px!important;max-height:52px!important}
  footer.corp-footer .corp-list,footer.corp-footer .corp-body{font-size:8px!important}
 }
`;
 style.textContent+=`
/* MPI-LOCATION-HEADING-RESTORE-v1: recuperar UBICACIÓN arriba del mapa. */
footer.corp-footer .mpi-location-reference{display:grid!important;grid-template-columns:82px minmax(0,1fr)!important;grid-template-rows:auto 56px!important;column-gap:6px!important;row-gap:4px!important;align-items:start!important}
footer.corp-footer .mpi-location-reference>.mpi-location-heading{grid-column:1/-1!important;grid-row:1!important;display:flex!important;align-items:center!important;gap:4px!important;margin:0 0 2px!important;padding:0!important;font-size:8.5px!important;line-height:1.1!important;color:#e5b64b!important;font-weight:800!important;letter-spacing:.3px!important}
footer.corp-footer .mpi-location-reference>.mpi-location-heading svg{display:inline-block!important;width:10px!important;height:10px!important;flex:0 0 10px!important}
footer.corp-footer .mpi-location-reference>.mpi-location-left{grid-column:1!important;grid-row:2!important;align-self:start!important;margin-top:2px!important}
footer.corp-footer .mpi-location-reference>.mpi-location-right{grid-column:2!important;grid-row:2!important;align-self:start!important}
footer.corp-footer .mpi-location-map-address>.mpi-location-mini-map{margin-top:0!important}
@media(min-width:901px) and (max-width:1200px){
 footer.corp-footer .mpi-location-reference{grid-template-columns:68px minmax(0,1fr)!important;grid-template-rows:auto 52px!important}
}
`;
 document.head.append(style);


 style.textContent+=`
/* Centrar cinta comercial y llamada a redes respecto a la columna de marca */
footer.corp-footer .corp-columns>div:first-child{display:flex!important;flex-direction:column!important;align-items:center!important;text-align:center!important}
footer.corp-footer .corp-columns>div:first-child .corp-tag{display:inline-flex!important;align-self:center!important;justify-content:center!important;text-align:center!important;margin-left:auto!important;margin-right:auto!important}
footer.corp-footer .mpi-footer-social-heading{width:100%!important;text-align:center!important;margin:10px auto 7px!important}
footer.corp-footer .mpi-footer-social-links{width:100%!important;display:flex!important;justify-content:center!important;align-items:center!important;margin-left:auto!important;margin-right:auto!important}
footer.corp-footer .mpi-footer-brand,footer.corp-footer .mpi-footer-lockup{width:100%!important;text-align:center!important;justify-content:center!important;align-items:center!important}
footer.corp-footer .mpi-footer-social-heading{margin:10px 0 7px;color:#e8b431;font-size:11px;font-weight:900;letter-spacing:1.25px;line-height:1.2;text-transform:uppercase}
footer.corp-footer .mpi-footer-social-links{margin-top:0!important}
footer.corp-footer .mpi-footer-social-links a{transition:transform .18s ease,background .18s ease}
footer.corp-footer .mpi-footer-social-links a:hover{transform:translateY(-2px);background:#f0c34d}
footer.corp-footer .corp-brand-title,footer.corp-footer .corp-brand-sub{display:none!important}
`;
 const locationMapStyle=make('style');
 locationMapStyle.id='mpi-location-map-space-v1';
 locationMapStyle.textContent=`
 /* El mapa y los datos de contacto comparten una fila debajo de Ubicación. */
 footer.corp-footer .mpi-location-reference{display:grid!important;grid-template-columns:minmax(0,1.18fr) minmax(0,.82fr)!important;gap:7px 10px!important;align-items:start!important}
 footer.corp-footer .mpi-location-left{grid-column:1!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:5px!important;min-width:0!important}
 footer.corp-footer .mpi-location-right{grid-column:2!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:8px!important;min-width:0!important}
 footer.corp-footer .mpi-location-heading{grid-column:1/-1!important;margin:0!important;line-height:1.2!important}
 footer.corp-footer .mpi-location-map-address{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:5px!important;width:100%!important;min-width:0!important}
 footer.corp-footer .mpi-location-map-address>.mpi-location-mini-map{position:relative!important;display:block!important;width:100%!important;max-width:none!important;height:82px!important;min-height:82px!important;max-height:82px!important;flex:none!important;box-sizing:border-box!important;margin:0!important;overflow:hidden!important}
 footer.corp-footer .mpi-location-map-address>.mpi-location-mini-map iframe{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;display:block!important;border:0!important}
 footer.corp-footer .mpi-location-right>.mpi-location-address{margin:0!important}
 footer.corp-footer .mpi-location-right .mpi-location-subtitle{margin:0 0 2px!important}
 @media(max-width:600px){
  footer.corp-footer .mpi-location-reference{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:5px 8px!important}
  footer.corp-footer .mpi-location-map-address>.mpi-location-mini-map{height:64px!important;min-height:64px!important;max-height:64px!important}
 }
 `;
 locationMapStyle.textContent+=`
 /* MPI-FOOTER-COMPACT-DESKTOP-v1: reduce altura sin ocultar contenido. */
 @media(min-width:901px){
  footer.corp-footer{padding:0!important}
  footer.corp-footer>.wrap{padding-left:clamp(18px,2.4vw,34px)!important;padding-right:clamp(18px,2.4vw,34px)!important}
  footer.corp-footer .corp-columns{grid-template-columns:minmax(0,1.12fr) minmax(0,1fr) minmax(0,1.12fr) minmax(0,1.08fr)!important;gap:0!important;padding:8px 0 7px!important;align-items:start!important}
  footer.corp-footer .corp-columns>div{padding:0 12px!important;min-width:0!important}
  footer.corp-footer .corp-columns>div:first-child{padding-left:0!important}
  footer.corp-footer .corp-columns>div+div{border-left:1px solid rgba(220,174,52,.48)!important}
  footer.corp-footer .corp-heading{font-size:10px!important;line-height:1.16!important;margin:0 0 5px!important;letter-spacing:.3px!important}
  footer.corp-footer .corp-body{font-size:10px!important;line-height:1.23!important;margin:0 0 4px!important}
  footer.corp-footer .corp-list{font-size:10px!important;line-height:1.2!important;gap:3px!important}
  footer.corp-footer .corp-list li{line-height:1.2!important}
  footer.corp-footer .corp-list a:before{margin-right:4px!important}
  footer.corp-footer .corp-pending,footer.corp-footer .corp-muted{font-size:9px!important;line-height:1.2!important;margin:3px 0!important}
  footer.corp-footer .corp-tag{font-size:8px!important;line-height:1.15!important;padding:4px 6px!important;margin:3px auto 4px!important}
  footer.corp-footer .mpi-footer-brand{margin:0 0 3px!important;min-height:0!important}
  footer.corp-footer .mpi-footer-lockup{margin:0 0 3px!important;gap:5px!important}
  footer.corp-footer .mpi-footer-emblem{width:34px!important;height:34px!important}
  footer.corp-footer .mp-footer-name{font-size:14px!important;line-height:1.08!important}
  footer.corp-footer .corp-columns>div:first-child .corp-body{max-width:260px!important}
  footer.corp-footer .mpi-footer-social-heading{font-size:9px!important;line-height:1.1!important;letter-spacing:.75px!important;margin:5px 0 4px!important}
  footer.corp-footer .mpi-footer-social-links{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;justify-content:center!important;gap:8px!important;margin:0 auto!important}
  footer.corp-footer .mpi-footer-social-links a{width:29px!important;height:29px!important;min-width:29px!important;border-radius:8px!important}
  footer.corp-footer .mpi-footer-social-links svg{width:15px!important;height:15px!important}
  footer.corp-footer .mpi-location-reference{display:grid!important;grid-template-columns:108px minmax(0,1fr)!important;gap:0 9px!important;align-items:start!important}
  footer.corp-footer .mpi-location-left{grid-column:1!important;grid-row:1!important;min-width:0!important}
  footer.corp-footer .mpi-location-right{grid-column:2!important;grid-row:1!important;gap:5px!important;min-width:0!important}
  footer.corp-footer .mpi-location-map-address{display:block!important;width:100%!important}
  footer.corp-footer .mpi-location-map-address>.mpi-location-mini-map{width:108px!important;max-width:108px!important;height:70px!important;min-height:70px!important;max-height:70px!important;margin:0!important;border-radius:7px!important}
  footer.corp-footer .mpi-location-address{font-size:9px!important;line-height:1.2!important;margin:0 0 4px!important}
  footer.corp-footer .mpi-location-subtitle{font-size:9px!important;line-height:1.15!important;margin:0 0 2px!important;gap:4px!important}
  footer.corp-footer .mpi-location-subtitle svg{width:11px!important;height:11px!important}
  footer.corp-footer .mpi-location-hours,footer.corp-footer .mpi-location-arrival{font-size:9px!important;line-height:1.18!important}
  footer.corp-footer .corp-footnote{padding:5px 0 5px!important;font-size:8px!important;line-height:1.15!important}
 }
 @media(min-width:901px) and (max-width:1200px){
  footer.corp-footer .corp-columns>div{padding-left:9px!important;padding-right:9px!important}
  footer.corp-footer .mpi-location-reference{grid-template-columns:88px minmax(0,1fr)!important;gap:0 7px!important}
  footer.corp-footer .mpi-location-map-address>.mpi-location-mini-map{width:88px!important;max-width:88px!important;height:64px!important;min-height:64px!important;max-height:64px!important}
  footer.corp-footer .corp-list,footer.corp-footer .corp-body{font-size:9.5px!important}
 }
 @media(max-width:900px){
  footer.corp-footer .corp-columns{padding-top:10px!important;padding-bottom:9px!important}
  footer.corp-footer .corp-heading{margin-bottom:5px!important}
  footer.corp-footer .mpi-footer-social-links{gap:8px!important}
  footer.corp-footer .mpi-footer-social-links a{width:30px!important;height:30px!important}
 }
`;
 locationMapStyle.textContent+=`
 /* MPI-LOCATION-ALIGN-COMPACT-v2: título y dirección al ras; mapa debajo del título. */
 @media(min-width:901px){
  footer.corp-footer .corp-columns{padding:3px 0 2px!important}
  footer.corp-footer .corp-columns>div{padding:0 7px!important}
  footer.corp-footer .corp-heading{font-size:8px!important;line-height:1.05!important;margin:0 0 2px!important;letter-spacing:.15px!important}
  footer.corp-footer .corp-body,footer.corp-footer .corp-list{font-size:7.8px!important;line-height:1.08!important}
  footer.corp-footer .corp-list{gap:1px!important}
  footer.corp-footer .corp-list li{line-height:1.08!important}
  footer.corp-footer .corp-tag{font-size:6.5px!important;line-height:1.05!important;padding:2px 4px!important;margin:2px auto!important}
  footer.corp-footer .mpi-footer-lockup{margin:0 0 1px!important;gap:3px!important}
  footer.corp-footer .mpi-footer-emblem{width:23px!important;height:23px!important}
  footer.corp-footer .mp-footer-name{font-size:10.5px!important;line-height:1.02!important}
  footer.corp-footer .mpi-footer-social-heading{font-size:7px!important;line-height:1!important;margin:3px auto 2px!important;letter-spacing:.25px!important}
  footer.corp-footer .mpi-footer-social-links{gap:4px!important}
  footer.corp-footer .mpi-footer-social-links a{width:19px!important;height:19px!important;min-width:19px!important;border-radius:5px!important}
  footer.corp-footer .mpi-footer-social-links svg{width:10px!important;height:10px!important}
  footer.corp-footer .mpi-location-reference{display:grid!important;grid-template-columns:76px minmax(0,1fr)!important;grid-template-rows:56px!important;column-gap:6px!important;row-gap:0!important;align-items:start!important}
  footer.corp-footer .mpi-location-reference>.mpi-location-heading{grid-column:1!important;grid-row:1!important;align-self:start!important;justify-self:start!important;margin:0 0 2px!important;font-size:8px!important;line-height:1.05!important}
  footer.corp-footer .mpi-location-reference>.mpi-location-left{grid-column:1!important;grid-row:1!important;align-self:start!important;margin-top:12px!important}
  footer.corp-footer .mpi-location-reference>.mpi-location-right{grid-column:2!important;grid-row:1!important;align-self:start!important;gap:2px!important;margin:0!important;padding:0!important}
  footer.corp-footer .mpi-location-map-address{margin:0!important;padding:0!important}
  footer.corp-footer .mpi-location-map-address>.mpi-location-mini-map{width:76px!important;max-width:76px!important;height:44px!important;min-height:44px!important;max-height:44px!important;margin:0!important;border-radius:4px!important}
  footer.corp-footer .mpi-location-address{font-size:7.6px!important;line-height:1.06!important;margin:0 0 2px!important;padding:0!important}
  footer.corp-footer .mpi-location-subtitle{font-size:7.5px!important;line-height:1.03!important;margin:0 0 1px!important;gap:2px!important}
  footer.corp-footer .mpi-location-subtitle svg{width:8px!important;height:8px!important}
  footer.corp-footer .mpi-location-hours,footer.corp-footer .mpi-location-arrival{font-size:7.4px!important;line-height:1.05!important}
  footer.corp-footer .corp-footnote{padding:2px 0!important;font-size:6.5px!important;line-height:1.02!important}
 }
 @media(min-width:901px) and (max-width:1200px){
  footer.corp-footer .mpi-location-reference{grid-template-columns:64px minmax(0,1fr)!important;grid-template-rows:52px!important;column-gap:4px!important}
  footer.corp-footer .mpi-location-map-address>.mpi-location-mini-map{width:64px!important;max-width:64px!important;height:40px!important;min-height:40px!important;max-height:40px!important}
  footer.corp-footer .mpi-location-reference>.mpi-location-left{margin-top:11px!important}
  footer.corp-footer .corp-body,footer.corp-footer .corp-list{font-size:7.2px!important}
 }
`;
 locationMapStyle.textContent+=`
/* MPI-MAP-WIDE-CENTER-v1: mapa más ancho y centrado verticalmente junto al texto. */
@media(min-width:901px){
 footer.corp-footer .mpi-location-reference{
  display:grid!important;
  grid-template-columns:132px minmax(0,1fr)!important;
  grid-template-rows:auto minmax(82px,1fr)!important;
  column-gap:8px!important;
  row-gap:0!important;
  align-items:stretch!important;
  min-height:104px!important;
 }
 footer.corp-footer .mpi-location-reference>.mpi-location-heading{
  grid-column:1!important;grid-row:1!important;
  align-self:start!important;justify-self:start!important;
  margin:0 0 3px!important;
 }
 footer.corp-footer .mpi-location-reference>.mpi-location-left{
  grid-column:1!important;grid-row:2!important;
  display:flex!important;align-items:center!important;justify-content:center!important;
  align-self:stretch!important;min-width:0!important;margin:0!important;padding:0!important;
 }
 footer.corp-footer .mpi-location-reference>.mpi-location-right{
  grid-column:2!important;grid-row:1 / span 2!important;
  align-self:start!important;min-width:0!important;
  display:flex!important;flex-direction:column!important;gap:4px!important;
  margin:0!important;padding:0!important;
 }
 footer.corp-footer .mpi-location-map-address{width:100%!important;margin:0!important;padding:0!important}
 footer.corp-footer .mpi-location-map-address>.mpi-location-mini-map{
  width:132px!important;max-width:132px!important;
  height:82px!important;min-height:82px!important;max-height:82px!important;
  margin:0!important;border-radius:6px!important;
 }
 footer.corp-footer .mpi-location-address{margin-top:0!important}
}
@media(min-width:901px) and (max-width:1200px){
 footer.corp-footer .mpi-location-reference{grid-template-columns:116px minmax(0,1fr)!important;min-height:96px!important;grid-template-rows:auto minmax(72px,1fr)!important}
 footer.corp-footer .mpi-location-map-address>.mpi-location-mini-map{width:116px!important;max-width:116px!important;height:72px!important;min-height:72px!important;max-height:72px!important}
}
`;
 locationMapStyle.textContent+=`
/* MPI-SOCIAL-GLYPH-SIZE-v2: iconos proporcionados por red; botones intactos. */
footer.corp-footer .mpi-footer-social-links a svg {
  display: block !important;
  width: 22px !important;
  height: 22px !important;
  max-width: 22px !important;
  max-height: 22px !important;
  flex: 0 0 auto !important;
  object-fit: contain !important;
}
/* Instagram tiene un trazo más ancho: se ajusta para no tocar los bordes. */
footer.corp-footer .mpi-footer-social-links a[aria-label*="Instagram" i] svg,
footer.corp-footer .mpi-footer-social-links a[href*="instagram" i] svg {
  width: 18px !important;
  height: 18px !important;
  max-width: 18px !important;
  max-height: 18px !important;
}
/* Facebook y TikTok conservan una presencia visual algo mayor. */
footer.corp-footer .mpi-footer-social-links a[aria-label*="Facebook" i] svg,
footer.corp-footer .mpi-footer-social-links a[href*="facebook" i] svg,
footer.corp-footer .mpi-footer-social-links a[aria-label*="TikTok" i] svg,
footer.corp-footer .mpi-footer-social-links a[href*="tiktok" i] svg {
  width: 24px !important;
  height: 24px !important;
  max-width: 24px !important;
  max-height: 24px !important;
}
`;
 locationMapStyle.textContent+=`
/* MPI-FOOTER-MOBILE-STACK-v1: evita solapamientos en celular y tablet. */
@media(max-width:900px){
 footer.corp-footer .corp-columns>div:nth-child(3){
  grid-column:1/-1!important;
  grid-row:auto!important;
  width:100%!important;
  min-width:0!important;
  height:auto!important;
  min-height:0!important;
  overflow:visible!important;
 }
 footer.corp-footer .mpi-location-reference{
  display:grid!important;
  grid-template-columns:minmax(0,1fr)!important;
  grid-template-rows:auto auto auto!important;
  gap:9px!important;
  width:100%!important;
  min-width:0!important;
  min-height:0!important;
  height:auto!important;
  overflow:visible!important;
  align-items:start!important;
 }
 footer.corp-footer .mpi-location-reference>.mpi-location-heading{
  grid-column:1!important;
  grid-row:1!important;
  position:static!important;
  display:flex!important;
  align-items:center!important;
  margin:0!important;
  padding:0!important;
  font-size:14px!important;
  line-height:1.2!important;
 }
 footer.corp-footer .mpi-location-reference>.mpi-location-left{
  grid-column:1!important;
  grid-row:2!important;
  display:block!important;
  position:static!important;
  width:100%!important;
  min-width:0!important;
  height:auto!important;
  min-height:0!important;
  margin:0!important;
  padding:0!important;
  overflow:visible!important;
 }
 footer.corp-footer .mpi-location-reference>.mpi-location-left .mpi-location-map-address{
  display:block!important;
  width:100%!important;
  max-width:none!important;
  margin:0!important;
  padding:0!important;
 }
 footer.corp-footer .mpi-location-reference>.mpi-location-left .mpi-location-mini-map{
  display:block!important;
  position:relative!important;
  width:100%!important;
  max-width:none!important;
  height:116px!important;
  min-height:116px!important;
  max-height:116px!important;
  margin:0!important;
  overflow:hidden!important;
 }
 footer.corp-footer .mpi-location-reference>.mpi-location-left .mpi-location-mini-map iframe{
  position:absolute!important;
  inset:0!important;
  display:block!important;
  width:100%!important;
  height:100%!important;
  border:0!important;
 }
 footer.corp-footer .mpi-location-reference>.mpi-location-right{
  grid-column:1!important;
  grid-row:3!important;
  display:flex!important;
  flex-direction:column!important;
  align-items:stretch!important;
  position:static!important;
  width:100%!important;
  min-width:0!important;
  height:auto!important;
  min-height:0!important;
  gap:7px!important;
  margin:0!important;
  padding:0!important;
  overflow:visible!important;
 }
 footer.corp-footer .mpi-location-reference .mpi-location-address{
  display:block!important;
  width:100%!important;
  max-width:none!important;
  margin:0!important;
  font-size:13px!important;
  line-height:1.35!important;
  white-space:normal!important;
  overflow-wrap:anywhere!important;
 }
 footer.corp-footer .mpi-location-reference .mpi-location-subtitle{
  display:flex!important;
  align-items:center!important;
  gap:5px!important;
  margin:0 0 2px!important;
  font-size:12px!important;
  line-height:1.25!important;
 }
 footer.corp-footer .mpi-location-reference .mpi-location-subtitle svg{
  width:14px!important;
  height:14px!important;
  flex:0 0 14px!important;
 }
 footer.corp-footer .mpi-location-reference .mpi-location-hours,
 footer.corp-footer .mpi-location-reference .mpi-location-arrival{
  display:block!important;
  width:100%!important;
  font-size:12px!important;
  line-height:1.35!important;
  white-space:pre-line!important;
  overflow-wrap:anywhere!important;
 }
 footer.corp-footer .corp-footnote{
  position:static!important;
  display:block!important;
  width:100%!important;
  height:auto!important;
  min-height:0!important;
  margin-top:10px!important;
  padding:9px 0!important;
  overflow:visible!important;
 }
 footer.corp-footer .corp-footnote *{
  position:static!important;
  max-width:100%!important;
  white-space:normal!important;
  overflow-wrap:anywhere!important;
 }
}
@media(max-width:600px){
 footer.corp-footer .corp-columns{grid-template-columns:minmax(0,1fr)!important;row-gap:12px!important}
 footer.corp-footer .corp-columns>div:nth-child(3){grid-column:1!important}
 footer.corp-footer .mpi-location-reference .mpi-location-mini-map{height:108px!important;min-height:108px!important;max-height:108px!important}
}
`;
 locationMapStyle.textContent+=`
 /* MPI-FOOTER-MOBILE-FINAL-v2: una sola columna real, sin anchos residuales ni solapamientos. */
 @media screen and (max-width:760px){
  body{padding-bottom:calc(118px + env(safe-area-inset-bottom,0px))!important}
  footer.corp-footer,footer.corp-footer>.wrap{width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important}
  footer.corp-footer>.wrap{padding-left:16px!important;padding-right:16px!important}
  footer.corp-footer .corp-columns{display:grid!important;grid-template-columns:minmax(0,1fr)!important;grid-auto-flow:row!important;row-gap:13px!important;column-gap:0!important;width:100%!important;min-width:0!important;height:auto!important;overflow:visible!important}
  footer.corp-footer .corp-columns>div,
  footer.corp-footer .corp-columns>div:nth-child(3){display:block!important;grid-column:1!important;grid-row:auto!important;width:100%!important;max-width:100%!important;min-width:0!important;height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important;box-sizing:border-box!important;padding:10px 0!important}
  footer.corp-footer .mpi-location-reference{display:flex!important;flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;gap:10px!important;grid-template-columns:none!important;grid-template-rows:none!important;grid-auto-flow:row!important;width:100%!important;max-width:100%!important;min-width:0!important;height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important;margin:0!important;padding:0!important;box-sizing:border-box!important}
  footer.corp-footer .mpi-location-reference>.mpi-location-heading{display:flex!important;position:static!important;order:0!important;grid-column:auto!important;grid-row:auto!important;width:100%!important;max-width:100%!important;margin:0!important;padding:0!important;font-size:15px!important;line-height:1.25!important;white-space:normal!important}
  footer.corp-footer .mpi-location-reference>.mpi-location-left{display:block!important;position:static!important;order:1!important;grid-column:auto!important;grid-row:auto!important;align-self:stretch!important;width:100%!important;max-width:100%!important;min-width:0!important;height:auto!important;min-height:0!important;max-height:none!important;margin:0!important;padding:0!important;overflow:visible!important}
  footer.corp-footer .mpi-location-reference>.mpi-location-left .mpi-location-map-address{display:block!important;position:static!important;width:100%!important;max-width:100%!important;min-width:0!important;height:auto!important;margin:0!important;padding:0!important}
  footer.corp-footer .mpi-location-reference>.mpi-location-left .mpi-location-mini-map{display:block!important;position:relative!important;width:100%!important;max-width:100%!important;height:145px!important;min-height:145px!important;max-height:145px!important;aspect-ratio:16/9!important;margin:0!important;padding:0!important;overflow:hidden!important;box-sizing:border-box!important}
  footer.corp-footer .mpi-location-reference>.mpi-location-left .mpi-location-mini-map iframe{display:block!important;position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;border:0!important}
  footer.corp-footer .mpi-location-reference>.mpi-location-right{display:flex!important;flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;position:static!important;order:2!important;grid-column:auto!important;grid-row:auto!important;width:100%!important;max-width:100%!important;min-width:0!important;height:auto!important;min-height:0!important;max-height:none!important;gap:9px!important;margin:0!important;padding:0!important;overflow:visible!important;box-sizing:border-box!important}
  footer.corp-footer .mpi-location-reference .mpi-location-address{display:block!important;position:static!important;width:100%!important;max-width:100%!important;min-width:0!important;margin:0!important;padding:0!important;font-size:14px!important;line-height:1.4!important;white-space:normal!important;overflow-wrap:break-word!important;word-break:normal!important}
  footer.corp-footer .mpi-location-reference .mpi-location-subtitle{display:flex!important;position:static!important;align-items:center!important;gap:6px!important;width:100%!important;margin:0 0 2px!important;font-size:13px!important;line-height:1.25!important;white-space:normal!important}
  footer.corp-footer .mpi-location-reference .mpi-location-subtitle svg{display:block!important;position:static!important;flex:0 0 15px!important;width:15px!important;height:15px!important}
  footer.corp-footer .mpi-location-reference .mpi-location-hours,
  footer.corp-footer .mpi-location-reference .mpi-location-arrival{display:block!important;position:static!important;width:100%!important;max-width:100%!important;min-width:0!important;margin:0!important;font-size:13px!important;line-height:1.4!important;white-space:pre-line!important;overflow-wrap:break-word!important}
  footer.corp-footer .corp-footnote{display:flex!important;flex-direction:column!important;align-items:flex-start!important;justify-content:flex-start!important;gap:7px!important;position:static!important;width:100%!important;max-width:100%!important;height:auto!important;min-height:0!important;max-height:none!important;margin:12px 0 0!important;padding:12px 0!important;overflow:visible!important;box-sizing:border-box!important}
  footer.corp-footer .corp-footnote *{position:static!important;display:inline!important;max-width:100%!important;white-space:normal!important;overflow-wrap:anywhere!important}
  footer.corp-footer .corp-footnote a{display:inline!important;overflow-wrap:anywhere!important;word-break:break-word!important}
 }
 @media screen and (max-width:380px){
  footer.corp-footer .mpi-location-reference>.mpi-location-left .mpi-location-mini-map{height:128px!important;min-height:128px!important;max-height:128px!important}
  footer.corp-footer .mpi-location-reference .mpi-location-address{font-size:13px!important}
 }
`;

 /* MPI-FOOTER-WIDTH-CASCADE-FIX-v3
    Corrige la causa real: las reglas premium de mayor especificidad mantenían el grid a dos columnas.
    Desktop: cuatro paneles. Móvil: cuatro bloques apilados al 100% del viewport. */
 const footerFinalStyle=document.createElement('style');
 footerFinalStyle.id='mpi-footer-width-cascade-fix-v3';
 footerFinalStyle.textContent=`
 html.mp-store #pieCorporativo.corp-footer{display:block!important;width:100%!important;max-width:none!important;min-width:0!important;box-sizing:border-box!important;overflow:visible!important}
 html.mp-store #pieCorporativo.corp-footer>.wrap{display:block!important;width:100%!important;max-width:1440px!important;min-width:0!important;margin-left:auto!important;margin-right:auto!important;padding-left:clamp(16px,2.2vw,32px)!important;padding-right:clamp(16px,2.2vw,32px)!important;box-sizing:border-box!important}
 html.mp-store #pieCorporativo.corp-footer .corp-columns{display:grid!important;width:100%!important;max-width:none!important;min-width:0!important;grid-template-columns:minmax(0,1.08fr) minmax(0,1fr) minmax(0,1.18fr) minmax(0,1.08fr)!important;grid-auto-flow:row!important;gap:clamp(10px,1.4vw,22px)!important;align-items:start!important;box-sizing:border-box!important}
 html.mp-store #pieCorporativo.corp-footer .corp-columns>div{display:block!important;grid-column:auto!important;grid-row:auto!important;order:0!important;width:auto!important;max-width:100%!important;min-width:0!important;height:auto!important;min-height:0!important;max-height:none!important;margin:0!important;padding:0 0 0 12px!important;border-left:1px solid rgba(220,174,52,.4)!important;overflow:visible!important;box-sizing:border-box!important}
 html.mp-store #pieCorporativo.corp-footer .corp-columns>div:first-child{padding-left:0!important;border-left:0!important}
 html.mp-store #pieCorporativo.corp-footer .corp-columns .corp-list{width:100%!important;max-width:100%!important;margin:0!important;padding-left:0!important}
 html.mp-store #pieCorporativo.corp-footer .corp-columns .corp-list li{min-width:0!important;overflow-wrap:anywhere!important;word-break:normal!important}
 html.mp-store #pieCorporativo.corp-footer .mpi-location-reference{width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important}
 html.mp-store #pieCorporativo.corp-footer .mpi-location-reference>.mpi-location-heading{display:flex!important;position:static!important;grid-column:1/-1!important;margin:0 0 5px!important}
 html.mp-store #pieCorporativo.corp-footer .mpi-location-reference>.mpi-location-left{min-width:0!important}
 html.mp-store #pieCorporativo.corp-footer .mpi-location-reference>.mpi-location-right{min-width:0!important}
 html.mp-store #pieCorporativo.corp-footer .corp-footnote{width:100%!important;max-width:100%!important;box-sizing:border-box!important}
 @media screen and (min-width:821px){
  html.mp-store #pieCorporativo.corp-footer .corp-columns{grid-template-columns:minmax(0,1.08fr) minmax(0,1fr) minmax(0,1.18fr) minmax(0,1.08fr)!important}
 }
 @media screen and (min-width:601px) and (max-width:820px){
  html.mp-store #pieCorporativo.corp-footer>.wrap{max-width:none!important}
  html.mp-store #pieCorporativo.corp-footer .corp-columns{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:16px!important}
  html.mp-store #pieCorporativo.corp-footer .corp-columns>div{padding:10px!important;border:0!important;border-top:1px solid rgba(220,174,52,.35)!important}
 }
 @media screen and (max-width:600px){
  html.mp-store #pieCorporativo.corp-footer{width:100vw!important;max-width:100vw!important;margin-left:calc(50% - 50vw)!important;margin-right:calc(50% - 50vw)!important;padding:16px 0 12px!important}
  html.mp-store #pieCorporativo.corp-footer>.wrap{display:block!important;width:100%!important;max-width:none!important;margin:0!important;padding:0 16px!important}
  html.mp-store #pieCorporativo.corp-footer .corp-columns{display:grid!important;grid-template-columns:minmax(0,1fr)!important;grid-auto-columns:minmax(0,1fr)!important;grid-auto-flow:row!important;gap:0!important;width:100%!important;max-width:none!important;min-width:0!important;padding:0!important;margin:0!important}
  html.mp-store #pieCorporativo.corp-footer .corp-columns>div,
  html.mp-store #pieCorporativo.corp-footer .corp-columns>div:first-child,
  html.mp-store #pieCorporativo.corp-footer .corp-columns>div:nth-child(2),
  html.mp-store #pieCorporativo.corp-footer .corp-columns>div:nth-child(3),
  html.mp-store #pieCorporativo.corp-footer .corp-columns>div:nth-child(4){display:block!important;grid-column:1!important;grid-row:auto!important;order:0!important;width:100%!important;max-width:none!important;min-width:0!important;height:auto!important;min-height:0!important;max-height:none!important;margin:0!important;padding:14px 0!important;border:0!important;border-top:1px solid rgba(220,174,52,.35)!important;overflow:visible!important;box-sizing:border-box!important}
  html.mp-store #pieCorporativo.corp-footer .corp-columns>div:first-child{border-top:0!important;padding-top:4px!important}
  html.mp-store #pieCorporativo.corp-footer .corp-columns>div:nth-child(3){grid-column:1!important;order:0!important}
  html.mp-store #pieCorporativo.corp-footer .corp-columns>div .corp-heading,
  html.mp-store #pieCorporativo.corp-footer .corp-columns>div .mpi-footer-social-heading{text-align:left!important}
  html.mp-store #pieCorporativo.corp-footer .corp-columns>div:first-child .mpi-footer-lockup{justify-content:flex-start!important}
  html.mp-store #pieCorporativo.corp-footer .corp-columns>div:first-child .corp-body,
  html.mp-store #pieCorporativo.corp-footer .corp-columns>div:first-child .corp-tag{text-align:left!important}
  html.mp-store #pieCorporativo.corp-footer .mpi-footer-social-links{display:flex!important;justify-content:flex-start!important;flex-wrap:wrap!important;gap:10px!important}
  html.mp-store #pieCorporativo.corp-footer .mpi-location-reference{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:9px!important;width:100%!important;max-width:none!important;min-width:0!important;height:auto!important;min-height:0!important;overflow:visible!important}
  html.mp-store #pieCorporativo.corp-footer .mpi-location-reference>.mpi-location-heading{order:0!important;width:100%!important}
  html.mp-store #pieCorporativo.corp-footer .mpi-location-reference>.mpi-location-left{order:1!important;width:100%!important}
  html.mp-store #pieCorporativo.corp-footer .mpi-location-reference>.mpi-location-left .mpi-location-map-address,
  html.mp-store #pieCorporativo.corp-footer .mpi-location-reference>.mpi-location-left .mpi-location-mini-map{display:block!important;width:100%!important;max-width:none!important;height:clamp(120px,38vw,170px)!important;min-height:clamp(120px,38vw,170px)!important;max-height:170px!important;overflow:hidden!important}
  html.mp-store #pieCorporativo.corp-footer .mpi-location-reference>.mpi-location-left .mpi-location-mini-map iframe{display:block!important;position:absolute!important;inset:0!important;width:100%!important;height:100%!important}
  html.mp-store #pieCorporativo.corp-footer .mpi-location-reference>.mpi-location-right{order:2!important;display:flex!important;flex-direction:column!important;gap:8px!important;width:100%!important}
  html.mp-store #pieCorporativo.corp-footer .mpi-location-reference .mpi-location-address,
  html.mp-store #pieCorporativo.corp-footer .mpi-location-reference .mpi-location-hours,
  html.mp-store #pieCorporativo.corp-footer .mpi-location-reference .mpi-location-arrival{width:100%!important;max-width:none!important;font-size:13px!important;line-height:1.4!important;overflow-wrap:anywhere!important}
  html.mp-store #pieCorporativo.corp-footer .corp-footnote{display:flex!important;flex-direction:column!important;align-items:flex-start!important;text-align:left!important;gap:7px!important;width:100%!important;margin-top:10px!important;padding:12px 0!important}
 }
 `;
 document.head.append(footerFinalStyle);


 /* MPI-FOOTER-MOBILE-TWO-COLUMNS-v4: distribución móvil equilibrada y ancho real de viewport. */
 const footerMobileTwoCols=document.createElement('style');
 footerMobileTwoCols.id='mpi-footer-mobile-two-columns-v4';
 footerMobileTwoCols.textContent=`
 @media screen and (max-width:600px){
  #pieCorporativo.corp-footer{
   position:relative!important;left:50%!important;transform:translateX(-50%)!important;
   display:block!important;width:100vw!important;max-width:100vw!important;min-width:0!important;
   margin:0!important;padding:16px 0 12px!important;overflow:visible!important;box-sizing:border-box!important;
  }
  #pieCorporativo.corp-footer>.wrap{
   display:block!important;width:100%!important;max-width:none!important;min-width:0!important;
   margin:0!important;padding:0 16px!important;box-sizing:border-box!important;
  }
  #pieCorporativo.corp-footer .corp-columns{
   display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;
   grid-template-rows:auto auto auto!important;grid-auto-flow:row!important;
   width:100%!important;max-width:none!important;min-width:0!important;
   gap:12px 16px!important;margin:0!important;padding:0!important;align-items:start!important;
   box-sizing:border-box!important;
  }
  #pieCorporativo.corp-footer .corp-columns>div,
  #pieCorporativo.corp-footer .corp-columns>div:first-child,
  #pieCorporativo.corp-footer .corp-columns>div:nth-child(2),
  #pieCorporativo.corp-footer .corp-columns>div:nth-child(3),
  #pieCorporativo.corp-footer .corp-columns>div:nth-child(4){
   display:block!important;position:static!important;order:0!important;
   width:100%!important;max-width:none!important;min-width:0!important;
   height:auto!important;min-height:0!important;max-height:none!important;
   margin:0!important;padding:12px 0!important;border:0!important;
   border-top:1px solid rgba(220,174,52,.35)!important;
   overflow:visible!important;box-sizing:border-box!important;
  }
  /* 1. Marca y redes: fila completa. */
  #pieCorporativo.corp-footer .corp-columns>div:first-child{
   grid-column:1/-1!important;grid-row:1!important;
   border-top:0!important;padding-top:2px!important;
   text-align:center!important;
  }
  #pieCorporativo.corp-footer .corp-columns>div:first-child .mpi-footer-lockup{justify-content:center!important}
  #pieCorporativo.corp-footer .corp-columns>div:first-child .corp-body,
  #pieCorporativo.corp-footer .corp-columns>div:first-child .corp-tag{text-align:center!important}
  #pieCorporativo.corp-footer .mpi-footer-social-heading{text-align:center!important}
  #pieCorporativo.corp-footer .mpi-footer-social-links{display:flex!important;justify-content:center!important;flex-wrap:wrap!important;gap:10px!important}
  /* 2 y 3. Dos paneles legibles que aprovechan el ancho del teléfono. */
  #pieCorporativo.corp-footer .corp-columns>div:nth-child(2){grid-column:1!important;grid-row:2!important}
  #pieCorporativo.corp-footer .corp-columns>div:nth-child(4){grid-column:2!important;grid-row:2!important}
  #pieCorporativo.corp-footer .corp-columns>div:nth-child(2),
  #pieCorporativo.corp-footer .corp-columns>div:nth-child(4){padding:12px 8px 12px 0!important}
  #pieCorporativo.corp-footer .corp-columns .corp-heading{font-size:12px!important;line-height:1.25!important;letter-spacing:.025em!important;margin:0 0 8px!important;text-align:left!important}
  #pieCorporativo.corp-footer .corp-columns .corp-list{display:flex!important;flex-direction:column!important;gap:6px!important;width:100%!important;max-width:100%!important;margin:0!important;padding:0!important;font-size:12px!important;line-height:1.32!important}
  #pieCorporativo.corp-footer .corp-columns .corp-list li{display:block!important;width:100%!important;min-width:0!important;padding:0!important;margin:0!important;font-size:12px!important;line-height:1.32!important;overflow-wrap:anywhere!important;word-break:normal!important}
  #pieCorporativo.corp-footer .corp-columns .corp-list a{display:inline!important;min-height:0!important;white-space:normal!important}
  #pieCorporativo.corp-footer .corp-columns>div:nth-child(4) .corp-list li:before{display:none!important}
  #pieCorporativo.corp-footer .corp-columns>div:nth-child(4) .corp-list li{padding-left:0!important}
  #pieCorporativo.corp-footer .corp-pending{font-size:11.5px!important;line-height:1.35!important;overflow-wrap:anywhere!important}
  /* 4. Ubicación ocupa toda la fila: mapa ancho y datos debajo, sin columnas estrechas. */
  #pieCorporativo.corp-footer .corp-columns>div:nth-child(3){grid-column:1/-1!important;grid-row:3!important;padding:12px 0!important}
  #pieCorporativo.corp-footer .mpi-location-reference{
   display:grid!important;grid-template-columns:minmax(0,1fr)!important;grid-template-rows:auto auto auto!important;
   grid-auto-flow:row!important;gap:9px!important;width:100%!important;max-width:none!important;min-width:0!important;
   height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important;margin:0!important;padding:0!important;
  }
  #pieCorporativo.corp-footer .mpi-location-reference>.mpi-location-heading{grid-column:1!important;grid-row:1!important;position:static!important;width:100%!important;margin:0 0 2px!important;text-align:left!important}
  #pieCorporativo.corp-footer .mpi-location-reference>.mpi-location-left{grid-column:1!important;grid-row:2!important;position:static!important;display:block!important;width:100%!important;max-width:none!important;min-width:0!important;height:auto!important;margin:0!important;padding:0!important}
  #pieCorporativo.corp-footer .mpi-location-reference>.mpi-location-left .mpi-location-map-address,
  #pieCorporativo.corp-footer .mpi-location-reference>.mpi-location-left .mpi-location-mini-map{display:block!important;position:relative!important;width:100%!important;max-width:none!important;height:clamp(125px,38vw,165px)!important;min-height:125px!important;max-height:165px!important;margin:0!important;overflow:hidden!important;box-sizing:border-box!important}
  #pieCorporativo.corp-footer .mpi-location-reference>.mpi-location-left .mpi-location-mini-map iframe{display:block!important;position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;border:0!important}
  #pieCorporativo.corp-footer .mpi-location-reference>.mpi-location-right{grid-column:1!important;grid-row:3!important;position:static!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:8px!important;width:100%!important;max-width:none!important;min-width:0!important;height:auto!important;margin:0!important;padding:0!important;overflow:visible!important}
  #pieCorporativo.corp-footer .mpi-location-reference .mpi-location-address,
  #pieCorporativo.corp-footer .mpi-location-reference .mpi-location-hours,
  #pieCorporativo.corp-footer .mpi-location-reference .mpi-location-arrival{display:block!important;position:static!important;width:100%!important;max-width:none!important;min-width:0!important;font-size:13px!important;line-height:1.38!important;overflow-wrap:anywhere!important}
  #pieCorporativo.corp-footer .corp-footnote{display:flex!important;flex-direction:column!important;align-items:center!important;text-align:center!important;gap:7px!important;width:100%!important;margin:10px 0 0!important;padding:12px 0!important;box-sizing:border-box!important}
 }
 @media screen and (max-width:360px){
  #pieCorporativo.corp-footer .corp-columns{gap:10px 10px!important}
  #pieCorporativo.corp-footer .corp-columns .corp-heading{font-size:11px!important}
  #pieCorporativo.corp-footer .corp-columns .corp-list,
  #pieCorporativo.corp-footer .corp-columns .corp-list li{font-size:11px!important}
 }
 `;
 document.head.append(footerMobileTwoCols);

 document.head.append(locationMapStyle);
 function applyExactFooterReference(){
  const footer=document.querySelector('footer.corp-footer');
  const cols=footer?.querySelector('.corp-columns');
  if(!footer||!cols||cols.children.length<4)return;
  const [brand,imports,location,support]=[...cols.children];
  const setText=(node,value)=>{if(node&&node.textContent!==value)node.textContent=value};
  window.MPI_BRAND?.renderFooter(config());
  const oldMap=location.querySelector('.mpi-footer-map-icon');if(oldMap)oldMap.remove();
  const reviewCards=document.querySelectorAll('#reviewsGrid .review-placeholder');
  const reviewTitles=['Ejemplo de reseña','Ejemplo de experiencia','Ejemplo de proyecto'];
  reviewCards.forEach((card,index)=>{
   const title=card.querySelector('h3'),paragraph=card.querySelector('p');
   setText(title,reviewTitles[index]||'Ejemplo de experiencia');
   setText(paragraph,'Reseña pendiente de autorización y publicación.');
   if(!card.querySelector('.mpi-review-bubble'))card.insertAdjacentHTML('afterbegin','<span class="mpi-review-bubble" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5 9.3 9.3 0 0 1-4-.9L3 21l1.7-4.2A8.4 8.4 0 1 1 20.5 11.5Z"/><circle cx="8.5" cy="11.5" r=".7" fill="#d99e16"/><circle cx="12" cy="11.5" r=".7" fill="#d99e16"/><circle cx="15.5" cy="11.5" r=".7" fill="#d99e16"/></svg></span>');
  });
  const desc=brand.querySelector('.corp-body');
  setText(desc,'Cubiertas, acabados y materiales para transformar tu proyecto.');
  const tag=brand.querySelector('.corp-tag');
  setText(tag,'IMPORTACIÓN · ASESORÍA · SOLUCIONES');
  // Un solo nombre comercial; retirar líneas duplicadas del bloque de marca.
  brand.querySelectorAll('.corp-brand-title,.corp-brand-sub,.corp-body').forEach(node=>{if(node!==desc)node.hidden=true});
  const disclaimer=brand.querySelector('.corp-muted');if(disclaimer)disclaimer.hidden=true;
  brand.querySelectorAll('*').forEach(node=>{
   if(node===brand||node.closest('.mpi-footer-lockup')||node.classList.contains('mp-footer-name'))return;
   if(node.children.length===0&&/^(mega prime importaciones|empresa:\\s*mega prime importaciones(?:\\s*·\\s*ecuador)?)$/i.test((node.textContent||'').trim()))node.hidden=true;
  });
  setText(imports.querySelector('.corp-heading'),'LÍNEAS DE PRODUCTOS');
  imports.querySelectorAll('.corp-list li').forEach(li=>{const a=li.querySelector('a');if(a&&/Herramientas de instalación/i.test(a.textContent))setText(a,'Herramientas y accesorios')});
  setText(support.querySelector('.corp-heading'),'CALIDAD Y SOPORTE');
  setText(support.querySelector('.corp-pending'),'Asesoría y acompañamiento en tu proyecto');
  support.querySelectorAll('.corp-list li').forEach(li=>{if(/^✓\\s*/.test(li.textContent))setText(li,li.textContent.replace(/^✓\\s*/,''))});
  const locationTitle=location.querySelector('.corp-heading');
  if(locationTitle&&!locationTitle.querySelector('svg')){
   locationTitle.classList.add('mpi-location-heading');
   locationTitle.replaceChildren();
   locationTitle.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8a7.2 7.2 0 0 0-7.2 7.2c0 5.2 7.2 13.2 7.2 13.2S19.2 14.2 19.2 9A7.2 7.2 0 0 0 12 1.8Zm0 10.1a2.9 2.9 0 1 1 0-5.8 2.9 2.9 0 0 1 0 5.8Z"/></svg>');
   locationTitle.append(document.createTextNode('UBICACIÓN'));
  }
  const footerData=config().footer||{};
  const loc=window.MP_LOCATION?.resolve(config().location||{})||{};
  const address=loc.address||footerData.location||footerData.address||'Dirección por confirmar';
  const hours=loc.hours&&loc.hours!=='Horario por confirmar'?loc.hours:(footerData.hours||'Horario por confirmar');
  const arrival=loc.arrival||'Consulta cómo llegar con nuestro equipo';
  let locationBlock=location.querySelector('.mpi-location-reference');
  if(!locationBlock){locationBlock=make('div',undefined,'mpi-location-reference');location.append(locationBlock)}
  const signature=JSON.stringify([address,hours,arrival,loc.openUrl,loc.embedUrl]);
  if(locationBlock.dataset.signature!==signature){
   locationBlock.dataset.signature=signature;
   locationBlock.replaceChildren();
   const addressNode=make('p',address,'mpi-location-address');
   const miniMap=make('div',undefined,'mpi-location-mini-map');
   if(loc.embedUrl){
    const frame=make('iframe');frame.src=loc.embedUrl;frame.title='Mapa de ubicación de Mega Prime Importaciones';frame.loading='lazy';frame.referrerPolicy='no-referrer-when-downgrade';frame.setAttribute('aria-label','Mapa de ubicación');miniMap.append(frame);
   }else{
    miniMap.style.cssText='display:flex;align-items:center;justify-content:center;color:#b88718;font-size:10px;font-weight:700';
    miniMap.textContent='Mapa de ubicación';
   }
   const hoursBox=make('div'),arrivalBox=make('div');
   const clock='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
   hoursBox.append(make('div','HORARIOS','mpi-location-subtitle'));
   hoursBox.querySelector('.mpi-location-subtitle').insertAdjacentHTML('afterbegin',clock);
   hoursBox.append(make('div',hours,'mpi-location-hours'));
   const directions=make(loc.openUrl?'a':'div','Cómo llegar','mpi-location-subtitle');
   if(loc.openUrl){
    directions.href=loc.openUrl;
    directions.target='_blank';
    directions.rel='noopener noreferrer';
    directions.setAttribute('aria-label','Cómo llegar a Mega Prime Importaciones en Google Maps');
   }
   directions.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10 21 3l-7 18-3-8z"/></svg>');
   arrivalBox.append(directions,make('div',arrival,'mpi-location-arrival'));
   const mapBox=make('div',undefined,'mpi-location-map-address');
   mapBox.append(miniMap);
   const leftColumn=make('div',undefined,'mpi-location-left');
   leftColumn.append(mapBox);
   const rightColumn=make('div',undefined,'mpi-location-right');
   rightColumn.append(addressNode,arrivalBox,hoursBox);
   if(locationTitle)locationBlock.append(locationTitle);
   locationBlock.append(leftColumn,rightColumn);
  }
  const zone=footer.querySelector('.social-zone'),grid=zone?.querySelector('.social-grid');
  let social=brand.querySelector('.mpi-footer-social-links');
  if(!social){social=make('div',undefined,'mpi-footer-social-links');social.setAttribute('aria-label','Redes sociales');brand.append(social)}
  let socialHeading=brand.querySelector('.mpi-footer-social-heading');
  if(!socialHeading){socialHeading=make('div','SÍGUENOS EN NUESTRAS REDES','mpi-footer-social-heading');brand.insertBefore(socialHeading,social)}
  if(grid){
   const links=[...grid.querySelectorAll('a.social-item')];
   const sig=links.map(a=>a.href).join('|');
   if(social.dataset.signature!==sig){
    social.dataset.signature=sig;social.replaceChildren();
    links.forEach(link=>{
     const a=link.cloneNode(true);a.removeAttribute('class');a.setAttribute('aria-label',link.textContent.trim());
     const span=a.querySelector('span:last-child');if(span)span.remove();
     a.querySelectorAll('svg').forEach(svg=>svg.setAttribute('fill','currentColor'));
     social.append(a);
    });
   }
  }
  if(zone&&!zone.hidden)zone.hidden=true;
 }

 function render(){const c=config(),experience=document.getElementById('experiencia'),footer=document.querySelector('footer.corp-footer'),reviews=document.getElementById('resenas');
  const reviewForm=document.getElementById('reviewForm');if(reviewForm&&!reviewForm.querySelector('[data-mp-review-back]')){const back=make('button','\u2190 Volver','btn');back.type='button';back.setAttribute('data-mp-review-back','1');back.onclick=()=>{reviewForm.classList.remove('open');const trigger=reviews?.querySelector('.reviews-actions button');trigger?.setAttribute('aria-expanded','false');trigger?.focus({preventScroll:true});reviews?.scrollIntoView({behavior:'smooth',block:'start'})};reviewForm.prepend(back);const bottom=make('button','Cerrar y volver','outline');bottom.type='button';bottom.onclick=back.onclick;reviewForm.append(bottom)}
  window.MPSections.apply(c);
  if(footer){const cols=footer.querySelector('.corp-columns');const locationCol=cols?.children?.[2];if(locationCol&&!locationCol.querySelector('.mpi-footer-map-icon')){const map=make('div',undefined,'mpi-footer-map-icon');map.setAttribute('aria-label','Icono ilustrativo de ubicación');map.innerHTML='<svg viewBox="0 0 96 72" role="img" aria-hidden="true"><rect x="1" y="1" width="94" height="70" rx="7" fill="#f4f0e5"/><path d="M4 18 28 4l18 16 22-15 24 13M4 52l22-14 19 17 22-17 25 13M19 4l-3 64M51 4l-4 64M79 4l-4 64" stroke="#d7d1c3" stroke-width="3" fill="none"/><path d="M48 14c-10 0-17 7-17 16 0 12 17 29 17 29s17-17 17-29c0-9-7-16-17-16Z" fill="#e5ad25"/><circle cx="48" cy="30" r="6" fill="#fff"/></svg><span>Ubicación<br>Ambato · Ecuador</span>';const heading=locationCol.querySelector('.corp-heading');locationCol.insertBefore(map,heading?.parentNode===locationCol?heading:locationCol.firstChild)}}
  applyExactFooterReference();
  // Reutilizar el mismo renderizador del CMS: nunca crear un segundo nombre ni un eslogan fijo.
  if(typeof window.MPI_RENDER_HEADER_BRAND==='function')window.MPI_RENDER_HEADER_BRAND(config());
  window.MPI_BRAND?.renderFooter(c);
  const contact=document.getElementById('contacto');
  // El contacto general ya está cubierto por el botón flotante global de WhatsApp y los datos del pie.
  // Se conserva la configuración del CMS, pero no se duplica como tarjeta/QR dentro de la experiencia.
  if(contact)contact.remove();
  if(!experience)return;
  // La calculadora se abre desde el paso 02 de la experiencia. No se duplica como banner superior.
  document.getElementById('calculadora')?.remove();
  document.querySelectorAll('.nav .wrap [data-mp-public-calculator]').forEach(link=>link.remove());
 }
 if(document.readyState==='loading')window.addEventListener('DOMContentLoaded',render);else render();window.addEventListener('mpi:cms-updated',render);
 const footerObserver=new MutationObserver(()=>{applyExactFooterReference()});
 const observeFooter=()=>{const footer=document.querySelector('footer.corp-footer');if(footer)footerObserver.observe(footer,{subtree:true,childList:true,characterData:true})};
 observeFooter();window.addEventListener('mpi:cms-updated',observeFooter);


 // Menú principal compacto: mantiene las rutas existentes y agrupa enlaces secundarios.
 (()=>{
  const primary=/^(INICIO|CUBIERTAS|ACABADOS|HERRAMIENTAS|MAQUINARIAS|ACCESORIOS|CALCULADORA|CATÁLOGO DIGITAL)$/i;
  const isPrimary=label=>{const name=String(label||'').trim().replace(/\s+/g,' ');if(window.matchMedia('(max-width: 760px)').matches)return /^(INICIO|CUBIERTAS|CALCULADORA)$/i.test(name);return primary.test(name)};
  let button=null,menu=null,observer=null;
  const style=document.createElement('style');
  style.id='mpi-nav-organizer-v1';
  style.textContent=`
   .nav .wrap .mpi-nav-more-button{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;margin-left:auto;padding:0 18px;border:0;border-left:1px solid #3b454b;background:transparent;color:#e8b94e;font:800 13px/1 Inter,Arial,sans-serif;letter-spacing:.04em;white-space:nowrap;cursor:pointer}
   .nav .wrap .mpi-nav-more-button:hover,.nav .wrap .mpi-nav-more-button[aria-expanded="true"]{background:#2b2720;color:#f2cb69}
   .nav .wrap .mpi-nav-more-button[hidden]{display:none!important}
   .mpi-nav-more-menu{position:fixed;z-index:10020;width:min(260px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;padding:7px;border:1px solid rgba(232,185,78,.48);border-radius:10px;background:#101a20;box-shadow:0 14px 36px rgba(0,0,0,.42)}
   .mpi-nav-more-menu[hidden]{display:none!important}
   .mpi-nav-more-menu a{display:flex;align-items:center;min-height:43px;padding:11px 13px;border-radius:7px;color:#f5f6f4;font-size:13px;font-weight:750;text-decoration:none;white-space:normal}
   .mpi-nav-more-menu a:hover,.mpi-nav-more-menu a:focus-visible{background:#2b2720;color:#e8b94e;outline:none}
   .mpi-nav-more-menu a[data-mp-hidden="true"]{display:none!important}
   @media(max-width:720px){.nav .wrap .mpi-nav-more-button{min-height:44px;padding:0 12px;font-size:11px;border-left:0}.mpi-nav-more-menu a{min-height:46px;font-size:14px}}
  `;
  if(!document.getElementById(style.id))document.head.append(style);
  const close=()=>{if(!button||!menu)return;button.setAttribute('aria-expanded','false');menu.hidden=true};
  const position=()=>{if(!button||!menu||menu.hidden)return;const r=button.getBoundingClientRect(),width=Math.min(260,window.innerWidth-24);menu.style.width=width+'px';menu.style.top=Math.min(window.innerHeight-12,Math.max(12,r.bottom+6))+'px';if(r.right-width>=12){menu.style.left='auto';menu.style.right=Math.max(12,window.innerWidth-r.right)+'px'}else{menu.style.left='12px';menu.style.right='auto'}};
  const open=()=>{if(!button||!menu)return;menu.hidden=false;button.setAttribute('aria-expanded','true');position()};
  const organize=()=>{
   const nav=document.querySelector('.nav .wrap');if(!nav)return;
   if(button&&button.parentElement!==nav){button.remove();menu?.remove();button=menu=null}
   if(menu){for(const a of [...menu.querySelectorAll('a')])if(isPrimary(a.textContent))nav.insertBefore(a,button||null)}
   const links=[...nav.querySelectorAll(':scope > a')];
   const secondary=links.filter(a=>!primary.test(a.textContent.trim().replace(/\s+/g,' ')));
   if(!secondary.length&&!(button&&button.parentElement===nav&&menu?.querySelector('a'))){button?.remove();menu?.remove();button=menu=null;return}
   if(!button){
    button=document.createElement('button');button.type='button';button.className='mpi-nav-more-button';button.textContent='MÁS OPCIONES ';button.setAttribute('aria-haspopup','true');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','mpiNavMoreMenu');
    const chevron=document.createElement('span');chevron.setAttribute('aria-hidden','true');chevron.textContent='⌄';button.append(chevron);
    button.addEventListener('click',()=>button.getAttribute('aria-expanded')==='true'?close():open());
    menu=document.createElement('div');menu.id='mpiNavMoreMenu';menu.className='mpi-nav-more-menu';menu.setAttribute('aria-label','Más opciones de navegación');menu.hidden=true;menu.addEventListener('click',e=>{if(e.target.closest('a'))close()});
    document.body.append(menu);nav.append(button);
   }
   for(const a of secondary)menu.append(a);
   const visible=[...menu.querySelectorAll('a')].filter(a=>a.getAttribute('data-mp-hidden')!=='true'&&!a.hidden);
   button.hidden=visible.length===0;
   if(!visible.length)close();
  };
  document.addEventListener('pointerdown',e=>{if(button&&!button.contains(e.target)&&menu&&!menu.contains(e.target))close()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&button?.getAttribute('aria-expanded')==='true'){close();button.focus()}});
  window.addEventListener('resize',()=>{organize();position()});window.addEventListener('scroll',()=>{if(button?.getAttribute('aria-expanded')==='true')close()},{passive:true});
  const start=()=>{organize();const nav=document.querySelector('.nav .wrap');if(nav&&!observer){observer=new MutationObserver(organize);observer.observe(nav,{childList:true,subtree:false})}};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
  window.addEventListener('mpi:cms-updated',organize);
 })();

})();
