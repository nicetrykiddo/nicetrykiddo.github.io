"""Export fallback WebP frames directly from the portfolio's WebGL renderer."""
import argparse
import base64
from pathlib import Path

from browser_check import ROOT, launch, serve, sync_playwright


def render():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--executable', type=Path)
    args = parser.parse_args()
    output = ROOT / 'art' / 'stills'
    output.mkdir(exist_ok=True)
    with serve(None) as url, sync_playwright() as driver:
        browser = launch(driver, args.executable, False)
        try:
            for fmt, width, height in [('wide',1440,900), ('phone',608,968)]:
                page = browser.new_page(reduced_motion='reduce', viewport={'width':width,'height':height})
                page.goto(url)
                page.evaluate("""async () => {
                  await document.fonts.ready;
                  const { createExpedition } = await import('./expedition.js');
                  const canvas = document.createElement('canvas');
                  const gl = canvas.getContext('webgl2', {preserveDrawingBuffer:true});
                  const scene = createExpedition(canvas,gl);
                  scene.resize(innerWidth, innerHeight, 1);
                  window.still = index => {
                    scene.draw(index, 2.47, {x:0,y:0},
                      {angle:0, lens:0, gear:0, visits:new Set([0,1,2,3,4])},1);
                    return canvas.toDataURL('image/webp', .84).split(',')[1];
                  };
                }""")
                for i in range(5):
                    encoded = page.evaluate('i => still(i)',i)
                    (output / f'{fmt}-{i}.webp').write_bytes(base64.b64decode(encoded))
                page.close()
        finally:
            browser.close()


if __name__ == '__main__':
    render()
