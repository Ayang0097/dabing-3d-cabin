window.CabinSubmission = (() => {
  let frame;
  const drawer = document.getElementById('drawer');
  function dispose() {
    frame?.remove();
    frame = null;
    drawer.classList.remove('submission-panel', 'submission-fitting');
  }
  function mount(body) {
    if (frame?.isConnected) return;
    dispose();
    drawer.classList.add('submission-panel');
    frame = document.createElement('iframe');
    frame.title = '公开投稿与换装';
    const url = new URL(document.getElementById('uploadBot').href);
    url.searchParams.set('embed', '1');
    frame.src = url.href;
    body.replaceChildren(frame);
  }
  window.addEventListener('message', event => {
    if (!frame || event.source !== frame.contentWindow || event.origin !== new URL(frame.src).origin) return;
    if (event.data?.type === 'cabin-submission-fitting') drawer.classList.toggle('submission-fitting', !!event.data.open);
    if (event.data?.type === 'cabin-submission-close') Cabin.close();
    if (event.data?.type === 'cabin-submission-saved') {
      CabinCommunity.submissionSaved(event.data.bot).then(ok=>{if(ok)Cabin.toast('投稿已保存，已为你打开 Bot 名片。');else Cabin.toast('投稿已保存，可在投稿名册中查找。');}).catch(()=>Cabin.toast('投稿已保存，可在投稿名册中查找。'));
    }
  });
  return {mount, dispose};
})();
