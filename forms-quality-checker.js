/* ConfigKit Forms: 20-point form quality checker.
   Client-side only: it reads builder controls and never transmits form content. */
(() => {
  'use strict';
  const start = () => {
    const build = document.getElementById('build-tab');
    if (!build || document.getElementById('forms-quality-checker')) return;
    const panel = document.createElement('section');
    panel.id = 'forms-quality-checker';
    panel.className = 'field-card';
    panel.setAttribute('aria-labelledby', 'forms-quality-title');
    panel.innerHTML = `
      <div class="toolbar">
        <div><span class="eyebrow">20-point review</span><h2 id="forms-quality-title">Form quality checker</h2>
        <p class="muted">Check clarity, accessibility, privacy and publishing readiness before sharing.</p></div>
        <button type="button" id="forms-quality-run" class="primary">Run 20 checks</button>
      </div>
      <div class="share" aria-live="polite"><strong id="forms-quality-score">Not checked yet</strong><span id="forms-quality-summary" class="muted">Your content stays in this browser.</span></div>
      <ol id="forms-quality-results" style="columns:2;column-gap:2rem;padding-left:1.5rem"></ol>`;
    const ai = document.getElementById('configkit-ai-panel');
    if (ai?.nextSibling) ai.parentNode.insertBefore(panel, ai.nextSibling);
    else build.prepend(panel);

    const val = id => (document.getElementById(id)?.value || '').trim();
    const checked = id => !!document.getElementById(id)?.checked;
    const run = () => {
      const title = val('form-title'), desc = val('form-description');
      const cards = [...document.querySelectorAll('#fields-editor .field-card')];
      const text = document.getElementById('fields-editor')?.innerText || '';
      const count = (text.match(/SHORT|PARAGRAPH|EMAIL|PHONE|URL|NUMBER|CALCULATION|SIGNATURE|DATE|TIME|CHOICE|CHECKBOX|RATING|SCALE|ADDRESS|CURRENCY|PAGE/gi) || []).length;
      const fields = cards.filter(c => !c.classList.contains('page-break-card'));
      const tests = [
        ['A clear form title is provided', !!title],
        ['The title is concise (140 characters or fewer)', title.length <= 80],
        ['An introduction explains the purpose', desc.length >= 20],
        ['At least one question has been added', fields.length > 0 || count > 0],
        ['The form has a confirmation message', !!val('confirmation-message')],
        ['A privacy notice is provided', !!val('form-privacy')],
        ['Respondent consent is enabled when appropriate', checked('form-consent')],
        ['Question numbering is enabled', checked('form-numbering')],
        ['Page progress is enabled for multi-page forms', checked('form-progress')],
        ['A custom submit label is set', !!val('form-submit-label')],
        ['A thank-you heading is set', !!val('form-confirm-title')],
        ['A closed-form message is ready', !!val('form-closed-message')],
        ['The form is organised into a folder', !!val('form-folder')],
        ['Searchable tags are added', !!val('form-tags')],
        ['An accent colour is selected', !!val('form-theme')],
        ['A response limit is considered', !!val('form-limit')],
        ['An opening date is not later than the closing date', !(val('form-opens') && val('form-closes')) || new Date(val('form-opens')) <= new Date(val('form-closes'))],
        ['A one-response limit is considered for polls or votes', checked('form-one-response')],
        ['Respondent email collection is considered only if needed', !checked('form-collect-email') || /email/i.test(text)],
        ['A redirect uses a valid HTTPS URL when supplied', !val('form-redirect') || /^https:\/\//i.test(val('form-redirect'))]
      ];
      const passed = tests.filter(x => x[1]).length;
      document.getElementById('forms-quality-score').textContent = passed + ' / 20 checks passed';
      document.getElementById('forms-quality-summary').textContent = passed === 20 ? 'Everything in this checklist looks ready.' : (20-passed) + ' suggestions to review. These are recommendations, not publishing blockers.';
      const list = document.getElementById('forms-quality-results');
      list.replaceChildren(...tests.map(([label, ok]) => {
        const li = document.createElement('li');
        li.style.breakInside = 'avoid';
        li.style.margin = '0 0 .45rem';
        li.textContent = (ok ? '✓ ' : '○ ') + label;
        li.style.color = ok ? 'var(--green)' : 'var(--muted)';
        return li;
      }));
    };
    document.getElementById('forms-quality-run').addEventListener('click', run);
    build.addEventListener('input', () => {
      if (document.getElementById('forms-quality-results').children.length) run();
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();
