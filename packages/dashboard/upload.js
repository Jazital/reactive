const input = document.querySelector('#extension-zip');
const zone = input.closest('.drop-zone');
const detail = document.querySelector('#upload-detail');
const button = input.form.querySelector('button');

function showSelection() {
  const file = input.files[0];
  const problem = file && (!/\.zip$/i.test(file.name) ? 'Choose a ZIP file.' :
    file.size > 50 * 1024 * 1024 ? 'Choose a ZIP no larger than 50 MB.' : '');
  input.setCustomValidity(problem || '');
  detail.textContent = problem || (file ? file.name : 'ZIP files up to 50 MB');
  button.disabled = !file || Boolean(problem);
}

input.addEventListener('change', showSelection);
zone.addEventListener('dragover', event => {
  if (!event.dataTransfer.types.includes('Files')) return;
  event.preventDefault();
  zone.dataset.dragging = '';
});
zone.addEventListener('dragleave', event => {
  if (!zone.contains(event.relatedTarget)) delete zone.dataset.dragging;
});
zone.addEventListener('drop', event => {
  event.preventDefault();
  delete zone.dataset.dragging;
  if (event.dataTransfer.files.length !== 1) {
    detail.textContent = 'Drop one extension ZIP at a time.';
    return;
  }
  input.files = event.dataTransfer.files;
  showSelection();
});
showSelection();
