# AppFinanzas

**Alcanza** es una app de finanzas personales para el teléfono. Responde primero "¿cuánto me queda para la quincena?". Los datos se guardan solo en el teléfono.

## Correr

```sh
npm install
npm run build     # docs/ (app instalable) y dist-pagina/ (un solo archivo)
npm start         # http://localhost:4173
npm test          # cuentas, fechas, respaldo
npm run test:app  # recorre la app en un navegador; antes: npm run build
```

## Cómo se calcula lo que queda

`libre = cuentas − apartado en metas − pagos con fecha antes del siguiente pago − lo que falta apartar`

- Todo el dinero son centavos enteros. Está en `src/lib/dinero.js`.
- Un periodo va de un día de pago al día antes del siguiente (`src/lib/periodos.js`). Si el pago se confirma antes, el periodo empieza ese día. No conoce días festivos.
- El agua del vitrolero es `libre / lo que había libre en el periodo`. La línea blanca es el nivel si se gastara parejo.
- El plan de deudas es una simulación por periodo (`simular` en `src/lib/cuentas.js`). Los intereses solo sirven para estimar fechas, el saldo lo corrige la persona.

## Carpetas

- `src/lib`: cuentas, fechas, guardado y acciones, sin interfaz.
- `src/tres`: escena 3D con Three.js. Formas y materiales hechos en código, sin modelos externos. Dibuja solo cuando algo se mueve.
- `src/ui`: pantallas y hojas con Preact. Sin WebGL se dibuja una versión plana.
- `publico`: página, manifiesto e iconos. `herramientas/iconos.mjs` los vuelve a dibujar.

## Publicar

GitHub Pages sirve la rama `main` desde la raíz. La app compilada está en `docs/` y el `index.html` de la raíz lleva ahí. Se instala en la pantalla de inicio y abre sin internet.

Para publicar un cambio: `npm run build`, commit de todo (también `docs/`) y push. La versión del modo sin internet cambia sola.

Librerías: Preact, Three.js y Lucide (MIT e ISC). Letras: Sansita y Asap (OFL).
