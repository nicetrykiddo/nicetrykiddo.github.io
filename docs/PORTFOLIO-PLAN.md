# Garv / nicetrykiddo · Portfolio plan

19 December 2026 · Proposed content and interaction changes for the existing [ASCII observatory](OBSERVATORY-PLAN.md). The December 19 one-page and master résumés are the sources for the draft copy. Confirm public credits and competition records against their original links during implementation.

## What should someone remember after one screen?

Garv reviews production software for security issues and has also been responsible for shipping it. Prioritize application security and vulnerability research roles. Give a recruiter a quick path to the one-page résumé and contact. Give an engineer a direct path to a public advisory and a project with measured results.

### Gate · draft copy

> **Garv** / nicetrykiddo<br>
> Application security & vulnerability research<br>
>
> I’ve reported vulnerabilities in Jenkins, Gitea and LibreNMS, with three published CVEs. I also led the four-person team behind NIIT University’s siNUsoid website, used by over 10,000 people.
>
> **View research**   ·   **One-page résumé**   ·   **Contact**

Give Garv and the handle a shared heading. Keep the handle in the page title and profile links. Show NIIT University, B.Tech CSE ’28 and C|PENT as a short secondary line. Put the current Windows and Linux practice under Labs. Keep a direct Writeups link in Research.

Make Experience the first expandable row. Give siNUsoid a clear title and dates. Explain the promotion from volunteer, responsibility for production releases, and work on registration and payments. Include the SinuScraper source. Describe authorized program work in general terms, following the latest résumés. Only include individual programs with public attribution.

## What each stop should show

| Stop | Visible on arrival | Open for details |
| --- | --- | --- |
| Research | Show the project, impact, CVE and advisory link for each finding. Lead with Jenkins. | Show the credited role, affected component, outcome and a relevant public writeup where available. |
| Competition | Separate individual results from team finishes. Show the three rows below and a short movrax60 captain line. | Group additional results by year. Include CSCTF contribution, Nullcon, Love at First Breach, campus wins, Dante, Zephyr, P.O.O. and dated lab profiles. |
| Projects | Give each of the three gears a project name and one concrete result. | Add the engineering question, personal contribution, one artifact or measurement and a limitation. Keep source links beside the claims. |
| Contact | Show a professional contact link, one-page résumé, GitHub and LinkedIn beside the map. | Put the site build notes here. Keep them collapsed initially. |

### Research · use the actual finding as the link text

- **Jenkins** · An unauthenticated request could cause a denial of service in Generic Webhook Trigger. Fixed in 2.5.0. CVE-2026-148502.
- **Gitea** · Tokens limited to public data could list private repositories. Co-reporter. CVE-2026-117646.
- **LibreNMS** · The NFSen integration exposed traffic data for devices outside a user’s permissions. CVE-2026-109354.

Give each row a stable URL. The dial previews the matching entry on hover or focus. A tap expands it. Keep the advisory reachable directly in HTML.

### Competition · three visible results

1. **Individual** · OffSec Gauntlet 2026. First in India twice, ninth worldwide in Arctic Howl and 34th in Vaultfall.
2. **Team** · HTB Cyber Apocalypse 2026. Seventh of 6,744 teams, 136 of 136 challenges solved.
3. **Individual** · Indian Army Terrier Cyber Quest 2026. Top 10 Bug Hunting finalist in the 36-hour national finale.

Use a neutral section title such as “Competitions” so the individual results stand apart from movrax60. Show the team name on each result only when the roster confirms it. Put HTB University CTF fifth of 1,014 and the solo Ynov eighth of 71 first in the expanded history. Keep the three fires linked to the three visible rows.

### Projects · show what Garv contributed

1. **FROSTBite** · “Sixteen workers tried to reserve the same signing nonce. Only one succeeded.” Pair the test result with the rollback limitation already described on the site. Replace the simplified counter with a compact, clearly labeled record of the test once the output is available.
2. **nxs** · A published Python package for authorized assessments across ten protocols. Show the package name and Garv’s role as author. Link the published package record.
3. **Abstruse v9** · Show the organizer’s side of a CTF. Garv wrote challenges and tested submission handling on the Python backend. Keep the later Abstruse competition win in the results history.

Keep ContextForge, LuaToolsLinux, Blue and LiveWall in More projects with their links and existing bookmarks. Add ITCC-Hunter as the satellite tracking project from the ISRO hackathon. Describe SpectraSeek as a co-developed prototype with a manuscript in preparation. Put ENTENTE and ciberNUtica teaching under campus leadership. Keep the long tool inventory and credential IDs in the private master résumé.

## Implementation order and checks

1. **First visit.** Revise the opening, public résumé and contact links, then correct co-reporting attribution. Use a public copy of the one-pager with personal phone and credential IDs omitted. Use LinkedIn for contact until a public email is chosen. Verify all three primary actions directly from the first screen.
2. **Review the work.** Rewrite the visible rows, then update the ring, fires and gear bindings in the same change. Match controls by stable IDs so reordering entries preserves the connection to the art. Check old Gitea and ContextForge bookmarks, open entries and browser Back. Keep demonstrations available only where they accurately illustrate the project.
3. **Polish and verify.** Keep all visuals ASCII, gentle scroll settling, optional audio and motion controls. Check keyboard, touch, reduced motion and fallback rendering. Test 320, 390, 1440 and 1919 px widths. Verify every visible claim and external destination. Date changing stats and distinguish personal scores from team results.
4. **Reader check.** After ten seconds on the landing screen, ask someone what role Garv fits and which two things he has done. In the next minute they should be able to find one credited advisory, one project result and the contact route without discovering an animation trick.

---

## Historical design notes

The earlier visual exploration below is retained for reference. The plan above guides the next revision.

### Original brief

Visitors should be able to identify the researcher, read a credited finding, see the CTF team’s record, and inspect the projects behind each skill.

## Structure and acceptance criteria

| Area | Design decision | Acceptance check |
| --- | --- | --- |
| Identity | Use the public handle and a hawkmoth as the visual signature. Pair a printed plate with an ASCII interpretation of the same illustration. | The identity, summary, and work link are immediately visible on desktop. Both views work with keyboard and touch. |
| Fieldwork | Give the Gitea disclosure and ContextForge their own editorial spreads, project pages and primary-source links. | Each card opens a distinct, directly addressable page and each page has a path back to the index. |
| Competition | Credit movrax60 for team finishes and link the roster and results. | Team placings clearly belong to the team and match CTFtime. |
| Toolkit | Organize demonstrated skills, frameworks, libraries and tools by what they support. | Every category has a concrete example or public project manifest. |
| Contact | Link the public professional profiles associated with the handle. | Contact and navigation work on phone, desktop and keyboard. |
| Motion | Resolve one stippled specimen into print, allow it to be switched back to ASCII, and give physical controls short feedback. | The reading position remains stable. Reduced-motion visitors see a finished plate immediately. |
| Polish | Review desktop and mobile screenshots, focus order, touch targets, layout overflow, missing resources, and script failures. | Repeat checks after changes, including with JavaScript disabled. |

## Skills and implementation choices

The strongest skills for this brief are editorial hierarchy, source verification, specimen illustration, responsive typography, accessible interaction design, motion choreography, and browser-based visual QA. The site uses self-hosted fonts, semantic HTML, CSS Grid, a small JavaScript module and optimized WebP imagery. Python and Pillow prepare the images and Playwright exercises the result in a real browser.

For a larger publication, Astro would fit a static case-study collection. For a team site with an application layer, the author’s movrax60 project already demonstrates Next.js, React and TypeScript. GSAP or Anime.js suit more elaborate timelines, Three.js suits interactive 3D scenes, and Apache ECharts suits a competition statistics explorer. This portfolio’s specimen transition and two case studies fit native CSS and JavaScript. The reel-by-reel reference notes accompany this plan.

## Frameworks, libraries, and tools worth knowing for this design

| Need | Best fit here | Where a different choice earns its cost |
| --- | --- | --- |
| Layout and publishing | HTML, CSS Grid, and responsive images keep three directly linked pages small and portable. | Astro content collections would support a growing publication with shared layouts. [Astro documentation](https://docs.astro.build/en/concepts/why-astro/) |
| UI components | Native links, buttons, and disclosure controls cover the complete interaction set. | React Bits, Watermelon UI, and Kokonut UI appear in the reel roundup. They offer examples to evaluate when a React interface needs a more elaborate component. [Component roundup](https://www.instagram.com/reel/DgKmsp3xCkv/) |
| Motion | CSS opacity transitions, easing, and reduced-motion queries handle the specimen change. | Anime.js or GSAP fits a multi-stage timeline. Three.js suits a genuinely three-dimensional subject. [Anime.js](https://animejs.com/) · [Three.js](https://threejs.org/) |
| Data | A semantic HTML table keeps all three team finishes available to screen readers and text browsers. | Apache ECharts would help explore a larger history by event or season. [Apache ECharts](https://echarts.apache.org/) |
| Art direction and polish | Taste Skill, the Sites design guidance, ImageGen, and the supplied Unslop guide informed the identity and visual review. | The workflow reel also identifies Emil Kowalski’s skills for motion craft, Impeccable for design critique, and Figma MCP for an existing design-file workflow. [Workflow reel](https://www.instagram.com/share/BAd5H-dynW/) |
| Verification | Playwright in Chromium for keyboard, touch, navigation, layout, and image-failure tests. Axe-core for automated accessibility checks. | Actual device testing would add coverage for mobile browser chrome and touch ergonomics. |
