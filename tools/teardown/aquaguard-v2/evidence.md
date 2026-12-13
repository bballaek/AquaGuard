# Evidence record: AquaGuard V2

**Intended use:** explaining the buoy on the dashboard and in the pitch. Not for fabrication.
**Output:** landscape A3 sheet (420 × 297 mm), NTS, shown in the web viewer with SVG, PNG and PDF export.
**Source:** `AquaGuard_1-2_STL/build.py` and its README (1:2 booth model, mm).

| Feature group | Evidence kind | Use in drawing |
| --- | --- | --- |
| Hemispheres R70 with flange, solar panel 135 × 100 on four posts | Supplied geometry | Kept. Shell wall thickness is illustrative. |
| Four arms at 0/90/180/270°, 100 mm, splayed 30° from vertical | Supplied geometry | Kept. |
| Temperature, pH, TDS and turbidity probes in cages | Supplied geometry | Probe shapes kept; cage windows drawn as hoops and bars. |
| Treatment leg tube, electrode cage with two iron plates | Supplied geometry | Kept; cage drawn as hoops and bars. |
| Hollow float with a tray, ESP32 + ADS1115 board and 18650 pack inside | Illustrative (the booth model is solid inside; components named in the proposal) | Layout and sizes are invented. |
| Inside view: 17 electronic items and the battery | Names from the team's interior picture | Positions, shapes and sizes are illustrative; wiring omitted except the drip loop. |
| Screw holes, LED, switch, waterline groove, colour bands, display base | Booth-model detail | Omitted. |

## Rebuild and proof

```sh
node tools/teardown/scripts/proof.cjs tools/teardown/aquaguard-v2/drawing.json /tmp/aquaguard-proof --quick
```
