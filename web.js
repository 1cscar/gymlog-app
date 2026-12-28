// 只有公開網頁版會載入這個檔案，在 App 程式之前執行。
window.GYMLOG_WEB = true;   // 第一次打開時不放範例紀錄

(() => {
  const sw = navigator.serviceWorker;
  if (!sw) return;
  const opened = Date.now(), hadVersion = !!sw.controller;
  let touched = false, pending = false;
  addEventListener('pointerdown', () => { touched = true; }, { once: true, capture: true });
  addEventListener('keydown', () => { touched = true; }, { once: true, capture: true });

  // 訓練進行中不重新載入，避免打斷輸入。
  const training = () => { try { return !!JSON.parse(localStorage.getItem('gymlog-prototype-1'))?.W; } catch { return false; } };

  sw.addEventListener('controllerchange', () => {
    if (!hadVersion) return;   // 第一次安裝，畫面已經是最新版
    if (!touched && Date.now() - opened < 15000) location.reload();
    else pending = true;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (pending && !training()) location.reload();
    else check();
  });
  const check = () => sw.getRegistration().then(r => r?.update()).catch(() => { });
  addEventListener('load', () => sw.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => { }));
})();
