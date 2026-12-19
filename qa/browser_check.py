#!/usr/bin/env python3
"""Exercise the Odyssey portfolio in Chromium without a frontend server.

Install Playwright and Chromium, then from the repository root run:
  python qa/browser_check.py --shots /tmp/odyssey-film-shots
Use --executable to select a system Chromium; --axe runs optional WCAG audits.
"""
import argparse
from io import BytesIO
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
from threading import Thread
from urllib.parse import urljoin

from PIL import Image
from playwright.sync_api import Error, expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
STAGES = ('moth', 'boundary', 'arena', 'checkpoint', 'signature')
CASES = (('gitea.html', 'gitea'), ('contextforge.html', 'contextforge'),
         ('research/gitea.html', 'gitea'), ('projects/contextforge.html', 'contextforge'))
WIDTHS = (320, 360, 390, 600, 768, 900, 1024, 1280, 1440, 1920)
CVE_NAMES = ('CVE-2026-148502', 'CVE-2026-117646', 'CVE-2026-109354')
CANVAS = '#film-canvas'

def pixels(canvas):
    with Image.open(BytesIO(canvas.screenshot(timeout=8000))) as image:
        return image.convert('L').resize((72, 48), Image.Resampling.BOX).tobytes()


class QuietHandler(SimpleHTTPRequestHandler):
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (ConnectionResetError, BrokenPipeError):
            pass

    def log_message(self, *args):
        pass


@contextmanager
def serve(url):
    if url:
        yield url
        return
    handler = partial(QuietHandler, directory=str(ROOT.parent))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/{ROOT.name}/index.html'
        finally:
            server.shutdown()
            thread.join()


def launch(playwright, executable, hardware):
    args = ['--use-gl=angle', '--use-angle=gl'] if hardware else ['--enable-unsafe-swiftshader']
    if executable:
        return playwright.chromium.launch(headless=True, executable_path=str(executable.resolve()), args=args)
    try:
        return playwright.chromium.launch(headless=True, args=args)
    except Error:
        for name in ('chromium', 'chromium-browser', 'google-chrome'):
            binary = shutil.which(name)
            if binary:
                return playwright.chromium.launch(headless=True, executable_path=binary, args=args)
        raise


def settled(page):
    page.evaluate('document.fonts.ready.then(() => true)')
    page.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))')


def visual_delta(a, b):
    return sum(abs(x-y) >= 12 for x, y in zip(a,b))


def no_overflow(page, report):
    b = page.evaluate("""() => {
      const w=document.documentElement.clientWidth;
      return {w,sw:document.documentElement.scrollWidth, out:
        [...document.querySelectorAll('header *, main *')].filter(e=>{
          const b=e.getBoundingClientRect();
          return b.width&&b.height&&(b.right>w+1||b.left < -1)
        }).slice(0,5).map(e=>e.localName+'.'+String(e.className))}
    }""")
    assert b['sw'] <= b['w'] + 1, (report, b)


class Suite:
    def __init__(self, browser, url, args):
        self.browser, self.url, self.args = browser, url, args
        self.issues, self.failures = set(), []

    def group(self, label, action):
        try:
            action()
        except (AssertionError, Error) as exc:
            self.failures.append(label)
            print(f'FAIL {label}\n  {exc}', flush=True)
        else:
            print(f'PASS {label}', flush=True)

    @contextmanager
    def page(self, *, width=1440, height=900, allowed=(), **opts):
        ctx = self.browser.new_context(viewport={'width': width, 'height': height}, **opts)
        page = ctx.new_page()
        page.set_default_timeout(5500)

        def ignore(url):
            return any(url.split('?')[0].endswith(suffix) for suffix in allowed)

        page.on('pageerror', lambda err: self.issues.add(f'JavaScript: {err}'))
        page.on('console', lambda msg: self.issues.add(f'Console: {msg.text}')
                if msg.type == 'error' and not allowed else None)
        page.on('response', lambda r: self.issues.add(f'HTTP {r.status}: {r.url}')
                if r.status >= 400 and not ignore(r.url) else None)
        page.on('requestfailed', lambda req: self.issues.add(f'{req.failure}: {req.url}')
                if req.failure != 'net::ERR_ABORTED' and not ignore(req.url) else None)
        try:
            yield page
        finally:
            ctx.close()

    def shot(self, page, name, **opts):
        if self.args.shots:
            page.screenshot(path=self.args.shots/(name+'.png'), **opts)

    def audit(self, page, name):
        if not self.args.axe:
            return
        page.add_script_tag(path=str(self.args.axe))
        violations = page.evaluate("""async () => {
          const result=await axe.run(document,{runOnly:{type:'tag',values:
            ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
          return result.violations.map(v=>[v.id,v.nodes.map(n=>n.target)]);
        }""")
        assert not violations, (name, violations)

    def layout(self):
        issues=[]
        with self.page(reduced_motion='reduce') as page:
            page.goto(self.url)
            expect(page.locator('h1')).to_have_count(1)
            for width in WIDTHS:
                page.set_viewport_size({'width':width,'height':900 if width>=768 else 844})
                settled(page)
                try:
                    no_overflow(page, f'index at {width}px')
                    if width in (390,1440):
                        self.audit(page,f'index-{width}')
                except AssertionError as exc:
                    issues.append(str(exc))
            page.set_viewport_size({'width':640,'height':450})
            try:
                no_overflow(page,'index at 640px reflow (1280px at equivalent 200%)')
            except AssertionError as exc:
                issues.append(str(exc))
        assert not issues, issues

    def scene_point(self, page, stage):
        page.locator(f'.beat[data-beat="{stage}"]').evaluate("element => element.scrollIntoView()")
        canvas = page.locator(CANVAS)
        expect(canvas).to_have_attribute('data-stage', stage)
        page.wait_for_function("Number(document.querySelector('canvas').dataset.scroll) === scrollY")
        return canvas

    def film(self, mobile):
        width, height = (390, 844) if mobile else (1440, 900)
        with self.page(width=width, height=height, has_touch=mobile, is_mobile=mobile) as page:
            page.goto(self.url)
            canvas = page.locator(CANVAS)
            expect(canvas).to_have_attribute('data-ready', 'true')
            expect(canvas).to_have_attribute('data-scene', 'expedition')
            no_overflow(page, f'active film at {width}px')
            worlds, images = [], []
            for index, stage in enumerate(STAGES):
                self.scene_point(page, stage)
                position = float(canvas.get_attribute('data-camera-z'))
                frame = pixels(canvas)
                if images:
                    assert visual_delta(frame, images[-1]) > 45, (width, stage, 'little scene change')
                    assert worlds[-1] - position > 7, (width, stage, 'insufficient camera travel')
                worlds.append(position)
                images.append(frame)
                self.shot(page, f'film-{width}-{index + 1}-{stage}')
            assert worlds[0] - worlds[-1] >= 55
            for index in (3, 1, 0):
                stage = STAGES[index]
                self.scene_point(page, stage)
                assert abs(float(canvas.get_attribute('data-camera-z')) - worlds[index]) < .07
                frame = pixels(canvas)
                assert visual_delta(frame, images[index]) < visual_delta(frame, images[-1])
            if mobile:
                page.set_viewport_size({'width': 320, 'height': 720})
                self.scene_point(page, 'moth')
                no_overflow(page, 'active film at 320px')
                page.locator('.opening a[href="#research"]').tap()
                expect(page).to_have_url(self.url + '#research')
                expect(canvas).to_have_attribute('data-stage', 'boundary')

    def wheel(self):
        with self.page() as page:
            page.goto(self.url)
            canvas = page.locator(CANVAS)
            expect(canvas).to_have_attribute('data-ready','true')
            page.evaluate("""() => {
              window.positions = [];
              let frames = 0;
              const observe = () => {
                window.positions.push(scrollY);
                if (++frames < 60) requestAnimationFrame(observe);
              };
              requestAnimationFrame(observe);
            }""")
            page.mouse.wheel(0, 800)
            page.wait_for_function('scrollY > 130')
            page.mouse.wheel(0, -950)
            page.wait_for_function('scrollY < 3')
            samples = page.evaluate('window.positions')
            assert len(set(samples)) >= 4, samples
            page.mouse.wheel(0, 1250)
            page.wait_for_function('scrollY > 55')
            page.locator("main a.route-main").evaluate("link => link.click()")
            expect(page).to_have_url(self.url+'#research')
            expect(canvas).to_have_attribute('data-stage', 'boundary')
            page.wait_for_timeout(260)
            assert abs(page.locator('#research').bounding_box()['y']) < 5

    def links(self):
        with self.page(reduced_motion='reduce') as page:
            for old, fragment in CASES:
                target=self.url+'#'+fragment
                page.goto('about:blank')
                page.goto(target)
                expect(page).to_have_url(target)
                expect(page.locator('#'+fragment)).to_be_visible()
                page.wait_for_function("""id=>{
                   const b=document.getElementById(id).getBoundingClientRect();
                   return b.top < innerHeight && b.bottom > 0;
                }""",arg=fragment)
                page.goto(urljoin(self.url,old))
                expect(page).to_have_url(urljoin(self.url, 'index.html') + '#' + fragment)
                expect(page.locator('#'+fragment)).to_be_visible()
            page.goto(self.url)
            ids = page.locator('[id]').evaluate_all('els=>els.map(e=>e.id)')
            assert len(ids) == len(set(ids)), 'duplicate IDs'
            local=page.locator('a[href]').evaluate_all("""els=>els.map(a=>new URL(a.href))
                .filter(u=>u.origin===location.origin && u.pathname===location.pathname && u.hash)
                .map(u=>decodeURIComponent(u.hash.slice(1)))""")
            missing = set(local).difference(ids)
            assert not missing, f'broken fragments: {missing}'
            for path, fragment in CASES:
                assert not page.locator(f'main a[href$="{path}"]').count(), (
                    f'{fragment} should not lead through the legacy path')

    def living_plate(self):
        with self.page() as page:
            page.goto(self.url)
            canvas = self.scene_point(page, 'boundary')
            start = page.evaluate('scrollY')
            first = pixels(canvas)
            page.wait_for_timeout(650)
            idle = pixels(canvas)
            assert sum(abs(a - b) for a, b in zip(first, idle)) >= 65
            page.mouse.move(1290, 240)
            page.wait_for_timeout(450)
            assert visual_delta(idle, pixels(canvas)) >= 5
            assert page.evaluate('scrollY') == start
            page.keyboard.press('p')
            frame = canvas.get_attribute('data-frame')
            page.wait_for_timeout(270)
            assert canvas.get_attribute('data-frame') == frame
            page.keyboard.press('p')
            expect(canvas).not_to_have_attribute('data-frame', frame)

    def anchors(self):
        with self.page() as page:
            page.goto(self.url)
            expect(page.locator(CANVAS)).to_have_attribute('data-ready','true')
            link=page.locator('.opening a[href="#research"]:visible')
            expect(link).to_have_count(1)
            link.click()
            expect(page).to_have_url(self.url+'#research')
            expect(page.locator(CANVAS)).to_have_attribute('data-stage','boundary')
            page.keyboard.press('Home')
            page.wait_for_function('scrollY<10')
            expect(page.locator(CANVAS)).to_have_attribute('data-stage','moth')
            for anchor, stage in (
                ('research','boundary'),('projects','checkpoint'),('arena','arena'),('contact','signature')
            ):
                page.goto('about:blank')
                page.goto(self.url+'#'+anchor)
                page.wait_for_function("""id=>{
                  const b=document.getElementById(id).getBoundingClientRect();
                  return b.top < innerHeight && b.bottom > 0;
                }""",arg=anchor)
                expect(page.locator(CANVAS)).to_have_attribute('data-stage',stage)
            page.goto(self.url)
            page.keyboard.press('Tab')
            focus=page.locator(':focus')
            href=focus.get_attribute('href')
            assert href and href.startswith('#') and 'skip' in focus.inner_text().lower(), (
                'first Tab is not a skip link',focus.inner_text())
            page.keyboard.press('Enter')
            assert page.url.endswith(href)

    def interactions(self):
        with self.page(width=390, height=844, has_touch=True, is_mobile=True) as page:
            page.goto(self.url)
            expect(page.locator('.identity')).to_have_text('Garv')
            expect(page.locator(CANVAS)).to_have_attribute('data-scene', 'expedition')
            page.locator('.opening a[href="#research"]').tap()
            expect(page).to_have_url(self.url+'#research')
            card = page.locator('details[data-artifact="gitea"]')
            trigger = card.locator('summary')
            trigger.scroll_into_view_if_needed()
            trigger.tap()
            expect(card).to_have_js_property('open', True)
            expect(card.locator('..').locator('a[href*="GHSA-wxcq-p34j-7cjj"]')).to_be_visible()
            trigger.press('Space')
            expect(card).to_have_js_property('open', False)

    def steady_type(self):
        for width, height in ((1440,900), (390,844), (320,568)):
            with self.page(width=width, height=height) as page:
                page.goto(self.url)
                expect(page.locator(CANVAS)).to_have_attribute('data-ready', 'true')
                targets = page.locator('h1, #research-title, #arena-title, #projects-title')
                motion_state = """targets => targets.map(element => {
                  const rect = element.getBoundingClientRect();
                  const styles = getComputedStyle(element);
                  return [Math.round(rect.x), Math.round(rect.y + scrollY),
                    styles.transform, styles.translate, styles.animationName, styles.transitionDuration];
                })"""
                first = targets.evaluate_all(motion_state)
                assert all(state[2:] == ['none', 'none', 'none', '0s'] for state in first)
                for offset in (.42, .79, 1.0, 1.7, 2.4, 2.8, 1.65, .62):
                    page.evaluate("offset => scrollTo(0, innerHeight * offset)", offset)
                    settled(page)
                    assert targets.evaluate_all(motion_state) == first, (width, offset)
                page.locator('#research').evaluate('element => element.scrollIntoView()')
                trigger = page.locator('#exhibit-gitea summary')
                trigger.click()
                settled(page)
                assert targets.evaluate_all(motion_state)[1] == first[1], (width, 'opened advisory')
                trigger.press('Space')
                expect(page.locator('#exhibit-gitea')).to_have_js_property('open', False)
                assert targets.evaluate_all(motion_state)[1] == first[1], (width, 'closed advisory')
                assert page.locator('.identity').evaluate("""element => element.childNodes.length === 1 &&
                    getComputedStyle(element).userSelect !== 'none'""")
                no_overflow(page, f'text at {width}px')

    def static(self, no_js):
        with self.page(width=390,height=844,java_script_enabled=not no_js,
                       reduced_motion='no-preference' if no_js else 'reduce') as page:
            page.goto(self.url)
            expect(page.locator('h1')).to_be_visible()
            expect(page.get_by_role('heading', name='Garv', exact=True)).to_be_visible()
            body=page.locator('body').inner_text()
            assert 'movrax60' in body.lower()
            self.shot(page,'fallback-no-js' if no_js else 'fallback-reduced-motion')
            for cve, domain in zip(CVE_NAMES,('jenkins.io','github.com/go-gitea','cve.org')):
                credit=page.locator(f'#research .credit[href*="{domain}"]')
                expect(credit).to_have_count(1)
                expect(credit).to_be_visible()
                expect(credit).to_have_text(cve)
                item=credit.locator('..').locator('details')
                trigger = item.locator('summary')
                trigger.focus()
                page.keyboard.press('Enter')
                expect(item).to_have_js_property('open', True)
                expect(credit).to_be_visible()
                page.keyboard.press('Space')
                expect(item).to_have_js_property('open', False)
            for stage in STAGES:
                beat=page.locator(f'.beat[data-beat="{stage}"]')
                expect(beat).to_be_visible()
                assert beat.inner_text().strip(), stage
            if no_js:
                expect(page.locator('.sound-toggle')).to_be_hidden()
                expect(page.locator(CANVAS)).to_have_css('opacity','0')
            page.goto('about:blank')
            page.goto(self.url)
            expect(page.locator(CANVAS)).to_have_css('opacity','0')
            assert page.locator('.stage-fallback').evaluate("""img=>{
                const b=img.getBoundingClientRect(),style=getComputedStyle(img);
                return img.naturalWidth>0&&b.width>80&&b.height>60&&
                    style.visibility!=='hidden'&&style.display!=='none'&&+style.opacity>0
            }"""), 'no visible fallback artwork'
            no_overflow(page,'no-JS' if no_js else 'reduced motion')
            page.locator('.opening a[href="#research"]:visible').first.click()
            expect(page).to_have_url(self.url+'#research')

    def stills_after_input(self):
        with self.page(width=390, height=650, reduced_motion='reduce') as page:
            page.goto(self.url+'#gitea')
            credit=page.locator('details[data-artifact="gitea"]')
            expect(credit).to_have_js_property('open', True)
            expect(page.locator(CANVAS)).to_have_css('opacity', '0')
            expect(page.locator('.stage-poster')).to_have_css('visibility','visible')
            credit.locator('summary').press('Space')
            expect(credit).to_have_js_property('open', False)
            credit.locator('summary').press('Enter')
            expect(credit).to_have_js_property('open', True)
            expect(page.locator(CANVAS)).to_have_css('opacity', '0')
            expect(page.locator('.stage-poster')).to_have_css('visibility','visible')
            expect(page.locator('.film-stage')).to_have_css('position','sticky')

        with self.page(width=390, height=650) as page:
            page.goto(self.url+'#projects')
            expect(page.locator(CANVAS)).to_have_css('opacity', '1')
            expect(page.locator('.stage-poster')).to_have_css('visibility','hidden')
            page.emulate_media(reduced_motion='reduce')
            expect(page.locator(CANVAS)).to_have_css('opacity', '0')
            expect(page.locator('.stage-poster')).to_have_css('visibility','visible')
            page.emulate_media(reduced_motion='no-preference')
            expect(page.locator(CANVAS)).to_have_css('opacity', '1')
            expect(page.locator('.stage-poster')).to_have_css('visibility','hidden')

    def missing_renderer(self):
        for fail in ('script', 'room', 'canvas', 'context-loss'):
            with self.page(width=390, height=650,
                           allowed=('film.js',) if fail=='script' else
                                   ('expedition.js',) if fail=='room' else ()) as page:
                if fail=='script':
                    page.route('**/film.js?*',lambda route: route.abort())
                elif fail=='room':
                    page.route('**/expedition.js?*',lambda route: route.abort())
                elif fail == 'canvas':
                    page.add_init_script("HTMLCanvasElement.prototype.getContext = () => null")
                page.goto(self.url+('#projects' if fail=='script' else '#contextforge'))
                if fail == 'context-loss':
                    expect(page.locator(CANVAS)).to_have_attribute('data-ready', 'true')
                    page.locator(CANVAS).evaluate("canvas => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
                expect(page.locator(CANVAS)).to_have_css('opacity','0')
                poster=page.locator('.stage-fallback')
                expect(poster).to_be_visible()
                assert poster.evaluate("""async img=>{await img.decode();
                    return img.naturalWidth>0
                }"""), fail
                card=page.locator('details[data-artifact="contextforge"]')
                if fail=='script':
                    page.locator('#more-projects > summary').press('Enter')
                    card.locator('summary').press('Enter')
                expect(card).to_have_js_property('open', True)
                expect(card.get_by_role('link',name='ContextForge Source')).to_be_visible()

    def landscape(self):
        for width, height in ((568, 320), (720, 450)):
            with self.page(width=width, height=height, has_touch=True, is_mobile=True) as page:
                page.goto(self.url)
                expect(page.locator(CANVAS)).to_have_attribute('data-ready', 'true')
                for section in ('research', 'arena', 'projects', 'contact'):
                    page.locator('#' + section).evaluate("el => el.scrollIntoView()")
                    settled(page)
                    no_overflow(page, f'{width}px {section} landscape')
                for item in page.locator('#projects summary').all():
                    item.tap()
                    expect(item.locator('..').get_by_role('link').first).to_be_visible()

    def compact_copy(self):
        for width, height in ((1440,900), (390,650), (320,740)):
            with self.page(width=width,height=height) as page:
                page.goto(self.url)
                settled(page)
                expect(page.get_by_role('heading',name='Garv',exact=True)).to_be_visible()
                expect(page.locator('main button:not(.example button, .landmark), .sound-credit')).to_have_count(0)
                expect(page.locator('.opening .identity-role')).to_contain_text('Offensive security')
                expect(page.locator('.opening .intro')).to_contain_text('three published CVEs')
                expect(page.locator('.opening .intro')).to_contain_text('10,000')
                expect(page.locator('#labs')).to_contain_text('Windows')
                expect(page.locator('.home span')).to_have_text('nicetrykiddo')
                expect(page.locator('#contact a[href*="linkedin.com"]')).to_be_visible()
                expect(page.locator('a[href="./Garv-Resume.pdf"]')).to_have_count(2)
                pdf = page.request.get(urljoin(self.url, 'Garv-Resume.pdf'))
                assert pdf.ok and pdf.body().startswith(b'%PDF-')
                expect(page.locator('#contact a')).to_have_count(5)
                team=page.locator('#arena .section-note a')
                expect(team).to_have_text('movrax60')
                expect(team).to_have_css('text-transform','none')
                families = ['JetBrains Mono', 'Newsreader', 'DM Sans']
                for family in families:
                    assert page.evaluate("""name => [...document.fonts].some(
                        f=>f.family.includes(name) && f.status==='loaded'
                    )""", family), f'self-hosted {family} did not load'
                text=page.locator('main').evaluate("""main=>{
                  const walker=document.createTreeWalker(main,NodeFilter.SHOW_TEXT);
                  const r=document.createRange();
                  const text=[];let node;
                  while(node=walker.nextNode()){
                    const value=node.textContent.trim(),el=node.parentElement;
                    if(!value||el.closest('canvas,svg,script,[hidden],.visually-hidden'))continue;
                    if(el.closest('details:not([open])')&&!el.closest('summary'))continue;
                    r.selectNodeContents(node);
                    if(![...r.getClientRects()].some(b=>b.width>1&&b.height>1))continue;
                    const style=getComputedStyle(el);
                    if(style.visibility!=='visible')continue;
                    text.push([value,parseFloat(style.fontSize),style.fontFamily]);
                  }
                  return text;
                }""")
                assert text, 'missing visible portfolio labels'
                small=[word for word,size,font in text if size<15 or not any(family in font for family in families)]
                assert not small, (width,small)
                for label in ('the edge','follow the signal','selected builds','team on ctftime'):
                    assert not any(label in word.lower() for word,*_ in text), f'old explanatory copy: {label}'
                no_overflow(page,f'portfolio labels at {width}px')

    def zoom(self):
        with self.page() as page:
            page.goto(self.url)
            canvas = page.locator(CANVAS)
            expect(canvas).to_have_attribute('data-ready', 'true')
            status = page.locator('[data-zoom-status]')
            heading = page.locator('h1')
            original_size = float(heading.evaluate("element => parseFloat(getComputedStyle(element).fontSize)"))
            original_span = float(canvas.get_attribute('data-view-span'))
            page.mouse.move(1120, 540)
            page.keyboard.down('Shift')
            try:
                page.mouse.wheel(0, 120)
                expect(status).to_have_text('Zoom 90 percent')
                assert page.evaluate('scrollY') == 0
                page.wait_for_function("initial => Number(document.querySelector('canvas').dataset.viewSpan) > initial", arg=original_span)
                assert float(heading.evaluate("element => parseFloat(getComputedStyle(element).fontSize)")) < original_size
                page.mouse.wheel(0, -120)
                expect(status).to_have_text('Zoom 100 percent')
            finally:
                page.keyboard.up('Shift')
            page.mouse.wheel(0, 650)
            page.wait_for_function('scrollY > 80')
            expect(status).to_have_text('Zoom 100 percent')
            page.keyboard.press('p')
            held = canvas.get_attribute('data-frame')
            held_span = float(canvas.get_attribute('data-view-span'))
            page.keyboard.press('-')
            expect(status).to_have_text('Zoom 90 percent')
            assert canvas.get_attribute('data-frame') == held
            assert float(canvas.get_attribute('data-view-span')) > held_span

        for width, height in ((1440,900), (390,844), (320,568)):
            with self.page(width=width, height=height, reduced_motion='reduce', has_touch=width < 781) as page:
                page.goto(self.url + '#research')
                status = page.locator('[data-zoom-status]')
                assert page.locator('.view-controls, .zoom-controls').count() == 0
                expect(page.locator('.motion-toggle')).to_be_hidden()
                for _ in range(5):
                    page.keyboard.press('=')
                expect(status).to_have_text('Zoom 140 percent')
                no_overflow(page, f'{width}px at 140 percent')
                poster = page.locator('.film-stage').bounding_box()
                heading = page.locator('#research-title').bounding_box()
                assert abs(poster['width'] - width) <= 1 and abs(poster['height'] - height) <= 1
                assert poster['x'] <= heading['x'] < heading['x'] + heading['width'] <= poster['x'] + poster['width']
                for _ in range(8):
                    page.keyboard.press('-')
                expect(status).to_have_text('Zoom 70 percent')
                page.keyboard.press('0')
                expect(status).to_have_text('Zoom 100 percent')
                assert page.locator('#research-title').evaluate("""element => {
                  const style = getComputedStyle(element);
                  return style.animationName === 'none' && style.transitionDuration === '0s' && style.transform === 'none';
                }""")

    def audio(self):
        for mobile in (False, True):
            opts = {'width':390,'height':844,'has_touch':True,'is_mobile':True} if mobile else {}
            with self.page(reduced_motion='reduce', **opts) as page:
                page.add_init_script("""(() => {
                  Object.defineProperty(navigator, 'getAutoplayPolicy', { configurable: true, value: () => 'disallowed' });
                  window.keyClicks = [];
                  const start = AudioBufferSourceNode.prototype.start;
                  AudioBufferSourceNode.prototype.start = function(...args) {
                    if (!this.loop && this.buffer?.duration < .1) {
                      keyClicks.push(this.buffer.getChannelData(0).some(v => Math.abs(v) > .05));
                    }
                    return start.apply(this, args);
                  };
                })();""")
                requests = []
                page.on('request', lambda req: requests.append(req.url) if req.url.endswith('.mp3') else None)
                page.goto(self.url)
                sound = page.get_by_role('button', name='Background music', exact=True)
                expect(sound).to_have_attribute('aria-pressed', 'false')
                assert not requests
                toggle = sound.tap if mobile else sound.click
                if mobile:
                    page.touchscreen.tap(280, 200)
                else:
                    page.mouse.click(1100, 200)
                expect(sound).to_have_attribute('aria-pressed', 'true')
                page.wait_for_function("""() => {
                  const score = document.querySelector('#score');
                  return !score.paused && !score.muted && score.volume === 1 && score.loop && score.currentTime > .12;
                }""")
                assert set(requests) == {urljoin(self.url, 'audio/gymnopedie.mp3')}
                score = page.locator('#score')
                score.evaluate('audio => { audio.currentTime = audio.duration - .35; }')
                page.wait_for_function("""() => {
                  const audio = document.querySelector('#score');
                  return !audio.paused && audio.currentTime > .03 && audio.currentTime < 1;
                }""")
                assert page.evaluate('keyClicks') == [True]
                if mobile:
                    page.touchscreen.tap(280, 200)
                else:
                    page.mouse.click(1100, 200)
                assert page.evaluate('keyClicks') == [True, True]
                page.wait_for_timeout(90)
                page.locator('main a.route-main').click()
                page.wait_for_function("keyClicks.length === 3")
                page.wait_for_timeout(90)
                page.locator('#exhibit-gitea summary').press('Enter')
                page.wait_for_function("keyClicks.length === 4")
                assert page.evaluate('keyClicks') == [True] * 4
                toggle()
                expect(sound).to_have_attribute('aria-pressed', 'false')
                expect(page.locator('#score')).to_have_js_property('paused', True)
                page.locator('#exhibit-gitea summary').press('Enter')
                assert page.evaluate('keyClicks.length') == 4
                sound.press('Enter')
                expect(score).to_have_js_property('paused', False)
                sound.press('Space')
                expect(score).to_have_js_property('paused', True)

    def archive(self):
        with self.page() as page:
            page.goto(self.url + '#research')
            canvas = page.locator(CANVAS)
            expect(canvas).to_have_attribute('data-stage', 'boundary')
            for item, angle in (('jenkins', .628), ('exhibit-gitea', 0), ('librenms', -.628)):
                page.locator('#' + item + ' summary').click()
                page.wait_for_function("""a => {
                    const state = document.querySelector('canvas').dataset;
                    return Number(state.lens) >= .95 && Math.abs(Number(state.angle) - a) < .04;
                }""", arg=angle)
                expect(page.locator('#research details[open]')).to_have_count(1)
                expect(page.locator('#research details[open] + .credit')).to_be_visible()
            page.locator('#librenms summary').press('Space')
            page.wait_for_function("Number(document.querySelector('canvas').dataset.lens)<.05")
            page.locator('.motion-toggle').click()
            expect(page.locator('.motion-toggle')).to_have_attribute('aria-pressed', 'true')
            frame=canvas.get_attribute('data-frame')
            page.locator('.chapters a[href="#contact"]').click()
            expect(page.locator('.chapters a[href="#contact"]')).to_have_attribute('aria-current','location')
            assert canvas.get_attribute('data-frame') == frame
            page.locator('.motion-toggle').click()
            expect(canvas).to_have_attribute('data-stage','signature')
            expect(canvas).not_to_have_attribute('data-frame', frame)

    def workshop(self):
        for width in (320, 390, 1440):
            with self.page(width=width, height=844, reduced_motion='reduce',
                           has_touch=width<781, is_mobile=width<781) as page:
                page.goto(self.url + '#projects')
                def activate(selector):
                    target=page.locator(selector)
                    if width<781:
                        target.tap()
                    else:
                        target.press('Enter')
                activate('#more-projects > summary')
                activate('#exhibit-contextforge summary')
                note='Decide on the next scene.'
                page.locator('#decision').fill(note)
                activate('#handoff button')
                expect(page.locator('#handoff output')).to_have_text('Session 2 · '+note)
                no_overflow(page, 'session note')
                activate('#frostbite summary')
                page.locator('#batch').press('ArrowRight')
                activate('#counter button')
                expect(page.locator('#counter output')).to_contain_text('After restart · 05')
                activate('#counter button')
                expect(page.locator('#counter output')).to_contain_text('After restart · 09')
                no_overflow(page, 'restart counter')
                activate('#more-projects > summary')
                activate('#luatools summary')
                page.locator('#folder').select_option('music')
                expect(page.locator('#paths output')).to_contain_text('~/orbit/music/bells.lua')
                no_overflow(page, 'path example')
                activate('.current a')
                expect(page.locator('#behind')).to_have_js_property('open',True)
                expect(page.locator('#field-notes')).to_have_js_property('open',False)
                activate('#field-notes summary')
                expect(page.locator('#field-notes')).to_have_js_property('open',True)
                no_overflow(page,'notes')
                activate('.home')
                page.wait_for_function('scrollY < 3')

    def landmarks(self):
        for width, height in ((1440, 900), (390, 844)):
            mobile = width < 781
            with self.page(width=width, height=height, has_touch=mobile, is_mobile=mobile) as page:
                page.goto(self.url)
                canvas = self.scene_point(page, 'moth')
                marks = page.locator('.landmark:visible')
                def activate(point):
                    point.tap() if mobile else point.click()
                expect(marks).to_have_count(1)
                activate(marks.first)
                page.wait_for_function("Math.abs(document.querySelector('#research').getBoundingClientRect().top) <= 1")
                expect(marks).to_have_count(3)
                if not mobile:
                    page.locator('#librenms summary').hover()
                    page.wait_for_function("Number(document.querySelector('canvas').dataset.angle)<-.58")
                    expect(page.locator('#research details[open]')).to_have_count(0)
                    expect(marks.nth(2).locator('span')).to_have_css('opacity','1')
                    page.mouse.move(40, 705)
                    page.wait_for_function("Number(document.querySelector('canvas').dataset.lens)<.05")
                    marks.nth(0).hover()
                    expect(page.locator('#jenkins summary.is-lit')).to_have_count(1)
                activate(marks.first)
                expect(page.locator('#jenkins')).to_have_js_property('open',True)
                expect(marks.first).to_have_attribute('aria-expanded', 'true')
                page.wait_for_function("Number(document.querySelector('canvas').dataset.lens)>.95")
                if not mobile:
                    # Even at full intensity there must be dark space between characters inside the lens.
                    with Image.open(BytesIO(canvas.screenshot())) as frame:
                        patch = frame.convert('L').crop((875,340,1110,560))
                        assert sum(patch.histogram()[:22]) > patch.width*patch.height*.25
                self.shot(page, f'archive-active-{width}')
                activate(marks.nth(2))
                expect(page.locator('#research details[open]')).to_have_id('librenms')
                activate(marks.nth(2))
                expect(page.locator('#research details[open]')).to_have_count(0)
                self.scene_point(page,'arena')
                activate(marks.nth(1))
                expect(marks.nth(1)).to_have_attribute('aria-expanded','true')
                expect(page.locator('.results .is-lit')).to_contain_text('Cyber Apocalypse')
                activate(marks.nth(1))
                expect(marks.nth(1)).to_have_attribute('aria-expanded','false')
                self.scene_point(page,'checkpoint')
                activate(marks.nth(1))
                expect(page.locator('#frostbite')).to_have_js_property('open',True)
                activate(page.locator('#counter button'))
                expect(page.locator('#counter output')).to_contain_text('04')
                self.scene_point(page,'signature')
                expect(marks).to_have_count(4)
                activate(marks.nth(1))
                expect(page).to_have_url(self.url+'#research')
                page.wait_for_function("Math.abs(document.querySelector('#research').getBoundingClientRect().top) <= 1")
                expect(canvas).to_have_attribute('data-stage', 'boundary')
                expect(page.locator('.sound-toggle')).to_be_visible()
                marks.nth(1).press('Enter')
                expect(page.locator('#exhibit-gitea')).to_have_js_property('open',True)
                page.keyboard.press('p')
                expect(marks).to_have_count(0)
                no_overflow(page, 'interactive scene')

    def settling(self):
        with self.page() as page:
            page.goto(self.url)
            self.scene_point(page, 'moth')
            page.mouse.wheel(0, 1400)
            page.wait_for_function('Math.abs(scrollY - 900) < 1')
            page.mouse.wheel(0, 90)
            page.wait_for_timeout(1300)
            assert 944 <= page.evaluate('scrollY') <= 964, 'pulled back while leaving a scene'
            page.mouse.wheel(0, 370)
            page.wait_for_timeout(1300)
            assert 1156 <= page.evaluate('scrollY') <= 1196, 'pulled away from mid-flight'
            page.mouse.wheel(0, 940)
            page.wait_for_function('scrollY > 1600')
            page.mouse.wheel(0, -610)
            page.wait_for_function('scrollY < 1480')
            expect(page.locator('.landmark:visible')).to_have_count(0)

        with self.page(width=390,height=844,has_touch=True,is_mobile=True) as page:
            page.goto(self.url)
            self.scene_point(page, 'moth')
            client = page.context.new_cdp_session(page)
            def touch(event, y=None):
                client.send('Input.dispatchTouchEvent',{'type':event, 'touchPoints':
                    [] if y is None else [{'x':180,'y':y}]})
            # A swipe starting on the gate must remain a scroll gesture.
            touch('touchStart',260)
            for y in (240,210,180,150,125,105):
                touch('touchMove',y)
            page.wait_for_timeout(230)
            touch('touchEnd')
            page.wait_for_function('scrollY > 85')
            assert page.url == self.url
            page.evaluate("scrollBy(0, document.querySelector('#research').getBoundingClientRect().top - 244)")
            touch('touchStart',330)
            for y in (300,260,220,180,150,130):
                touch('touchMove',y)
            page.wait_for_timeout(230)
            touch('touchEnd')
            page.wait_for_function("Math.abs(document.querySelector('#research').getBoundingClientRect().top) <= 1")

    def run(self):
        groups = [
            ('interactive ASCII landmarks with hover, taps, navigation and keyboard', self.landmarks),
            ('gentle scroll settling, escape, reversal and native touch swipe', self.settling),
            ('archive lens, three pointer positions, visual pause and navigation', self.archive),
            ('local demos, notes and return to gate on phone and desktop', self.workshop),
            ('single-page layout across 10 widths, zoom reflow, optional 2 WCAG audits', self.layout),
            ('continuous desktop observatory, reverse, native wheel', lambda: self.film(False)),
            ('continuous phone observatory, reverse, 320px touch', lambda: self.film(True)),
            ('idle and pointer motion on real canvas pixels, and manual pause', self.living_plate),
            ('readable portfolio copy and actual font loading', self.compact_copy),
            ('zoom and pause shortcuts over full-screen artwork', self.zoom),
            ('default-on score, gesture unlock, loop, cues and mute on mouse, touch and keyboard', self.audio),
            ('research entry, four deep links, native Home, and keyboard skip', self.anchors),
            ('direct case anchors and legacy bookmark redirects', self.links),
            ('touch evidence and native keyboard disclosure', self.interactions),
            ('wheel easing, reversal and anchor interrupt', self.wheel),
            ('untransformed, selectable headings at three widths', self.steady_type),
            ('short landscape layout and project links on touch', self.landscape),
            ('reduced motion: artwork, credits, primary links', lambda: self.static(False)),
            ('no JavaScript: artwork, credits, primary links', lambda: self.static(True)),
            ('reduced motion remains static after deep links, disclosures and changing the setting', self.stills_after_input),
            ('chapter art, keyboard reading and sources survive failed script or canvas', self.missing_renderer),
        ]
        for label, action in groups:
            self.group(label, action)
        if self.issues:
            for failure in sorted(self.issues):
                print('FAIL resource/console:',failure)
        return int(bool(self.issues or self.failures))


def main():
    parser=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--url',help='home document URL; default serves the checkout on loopback')
    parser.add_argument('--shots',type=Path,help='capture directory outside the published site')
    parser.add_argument('--executable',type=Path,help='use a specified Chromium binary')
    parser.add_argument('--hardware',action='store_true',help='request desktop OpenGL instead of software fallback')
    parser.add_argument('--axe',type=Path,help='run optional local axe-core/axe.min.js')
    args=parser.parse_args()
    if args.shots:
        args.shots.mkdir(exist_ok=True,parents=True)
    if args.axe and not args.axe.is_file():
        parser.error('axe script does not exist')
    with serve(args.url) as url, sync_playwright() as p:
        browser=launch(p,args.executable,args.hardware)
        try:
            print(f'Chromium {browser.version}; axe={args.axe or "disabled"}',flush=True)
            return Suite(browser,url,args).run()
        finally:
            browser.close()


if __name__ == '__main__':
    raise SystemExit(main())
