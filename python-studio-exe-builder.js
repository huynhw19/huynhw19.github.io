/* ConfigKit Python Studio · VIP Windows EXE Builder
 * PyInstaller runs on a native Windows runner, not inside browser Pyodide.
 */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const panel = $('package-panel');
  const select = $('package-preset');
  const install = $('install-package');
  if (!panel || !select || !install) return;

  const option = document.createElement('option');
  option.value = 'pyinstaller';
  option.textContent = 'PyInstaller · Windows EXE builder (GitHub Actions)';
  select.append(option);

  const card = document.createElement('section');
  card.className = 'panel';
  card.id = 'exe-builder-panel';
  card.innerHTML = `
    <div class="split">
      <div><h2>🪟✨ VIP Windows EXE Builder</h2>
      <p class="muted">Prepare a real Windows executable from your Python project using PyInstaller on a Windows build runner.</p></div>
      <span class="pill">PyInstaller · Windows</span>
    </div>
    <p>PyInstaller cannot run inside this browser-based Pyodide session. This builder creates a GitHub Actions workflow that installs PyInstaller on Windows and packages your <code>main.py</code> into an executable.</p>
    <div class="status">💡 Tip: use <strong>Download .py</strong> above and save your project in your GitHub repository as <code>main.py</code>. Then add the generated workflow at <code>.github/workflows/build-python-exe.yml</code>.</div>
    <div class="actions">
      <button type="button" class="primary" id="generate-exe-workflow">⬇ Generate Windows EXE workflow</button>
      <a class="btn" href="https://pyinstaller.org/en/latest/" target="_blank" rel="noopener noreferrer">PyInstaller guide ↗</a>
    </div>
    <p class="runtime">After adding the workflow and <code>main.py</code> to your repository, open GitHub Actions and run <strong>Build Python EXE</strong>. The resulting executable is uploaded as a downloadable workflow artifact. This uses GitHub Actions' available usage limits; no API key is required.</p>
    <div id="exe-builder-message" class="status" role="status" aria-live="polite">Ready to prepare your Windows build workflow.</div>
  `;
  panel.insertAdjacentElement('afterend', card);

  const workflow = [
    'name: Build Python EXE',
    '',
    'on:',
    '  workflow_dispatch:',
    '  push:',
    '    paths:',
    '      - "main.py"',
    '      - "requirements.txt"',
    '      - ".github/workflows/build-python-exe.yml"',
    '',
    'permissions:',
    '  contents: read',
    '',
    'jobs:',
    '  build-windows-exe:',
    '    runs-on: windows-latest',
    '    steps:',
    '      - name: Check out project',
    '        uses: actions/checkout@v4',
    '',
    '      - name: Set up Python',
    '        uses: actions/setup-python@v5',
    '        with:',
    "          python-version: '3.12'",
    '',
    '      - name: Install project dependencies',
    '        shell: pwsh',
    '        run: |',
    '          python -m pip install --upgrade pip',
    '          if (Test-Path requirements.txt) { python -m pip install -r requirements.txt }',
    '          python -m pip install pyinstaller',
    '',
    '      - name: Build standalone Windows executable',
    '        run: python -m PyInstaller --noconfirm --clean --onefile --name ConfigKitPythonApp main.py',
    '',
    '      - name: Upload EXE artifact',
    '        uses: actions/upload-artifact@v4',
    '        with:',
    '          name: ConfigKit-Python-Windows-EXE',
    '          path: dist/ConfigKitPythonApp.exe',
    '          if-no-files-found: error',
    '          retention-days: 14',
    ''
  ].join('\n');

  function downloadWorkflow() {
    const blob = new Blob([workflow], { type: 'text/yaml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'build-python-exe.yml';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $('exe-builder-message').textContent = 'Workflow file generated. Add it to .github/workflows/build-python-exe.yml, add your main.py, then run the Build Python EXE workflow in GitHub Actions.';
    $('exe-builder-message').className = 'status good';
  }

  $('generate-exe-workflow').addEventListener('click', downloadWorkflow);

  // Stop the normal Pyodide package installer from trying to install PyInstaller.
  install.addEventListener('click', (event) => {
    if (select.value !== 'pyinstaller') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('exe-builder-message').textContent = 'PyInstaller needs a native Windows build environment. Generate the workflow below to build your EXE safely on GitHub Actions.';
    $('exe-builder-message').className = 'status';
  }, true);
})();
