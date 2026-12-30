// Shared storage adapter. Native dialogs in Tauri; browser download / upload otherwise.
export const isDesktop = Boolean(window.__TAURI__?.core?.invoke);
const invoke = (...args) => window.__TAURI__.core.invoke(...args);
function download(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function saveDrill({path, as, content, name}) {
  if (isDesktop) {
    if (path && !as) { await invoke('write_text_file', {path, content}); return {path}; }
    const result = await invoke('save_drill_dialog', {defaultName: name, content});
    return result ? {path: result} : {cancelled: true};
  }
  download(name, new Blob([content], {type:'application/json;charset=utf-8'}));
  return {path:null};
}
export async function openDrill(input) {
  if (isDesktop) return await invoke('open_drill_dialog');
  return new Promise((resolve, reject) => {
    input.value = '';
    const changed = async () => {
      input.removeEventListener('change', changed);
      const file = input.files?.[0];
      if (!file) return resolve(null);
      try { resolve({content: await file.text(), path:null}); }
      catch (e) { reject(e); }
      finally { input.value = ''; }
    };
    input.addEventListener('change', changed, {once:true});
    input.click();
  });
}
export async function savePng(name, dataUrl) {
  if (isDesktop) {
    const result = await invoke('save_png_dialog', {defaultName:name, dataBase64:dataUrl});
    return {cancelled:!result};
  }
  const response = await fetch(dataUrl);
  download(name, await response.blob());
  return {cancelled:false};
}
