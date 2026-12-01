/* Browser-tab favicon: verbatim 64×64 PNG from pinned Public INK assets/favicon.png (Git blob a480dd6c727857c3d773434719ce5ef4f371327d). Design preview only. */
{
  const inkDesignTabIcon=document.createElement('link');
  inkDesignTabIcon.rel='icon';
  inkDesignTabIcon.type='image/png';
  inkDesignTabIcon.setAttribute('sizes','64x64');
  inkDesignTabIcon.href='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAABmJLR0QA/wD/AP+gvaeTAAAErklEQVR4nM2aWWhdVRSGv3XHeO9N0yG1DohGpS8pFcygUkEUcaRIi4oKBQmIKFXQUK2pQl6SqBWhQZEiivhqg9Ojj1bJ5ADiQEL0QYitMVN7b5Le4SxfpGZscvfeZ5/8T2HnrLX//Wet/+y9T4SIkOsa+EyFhwBE+TR/7JaDUfCIRTEpgAp7L/4cY09UPCSKSbd0fru9kor/s2j+IBWLb58+2jzrm0skFVBJJ1pZKn6sqNoSBZdIBJBAb185FqwY84FoPEC4a/mQrjLmh4pn1PV8va2sqQkgvuxXpXRR66c6bz3nk4/3CiiTuo+ViwdIFtNyr28+3gVQZc33vap43wt4bYH6N07XzleSZ4DMGo8UCsmaXRy5qeCLk9cKmK8kHmbtxQNks8ULB3zxAc8CqErbug+Jrv+MQ3hrgVzX0B6V4KcNPKoSDxrzL9/2a+ik8FkBUnl+o08GldhzoXJZPJmPSbJvDl5BWf8AajYYMickr8t33DwRJi/wVQFl2tn44gEySvHFsOgsRugV8N9ff4xLu/8KKORjyfIN+SP7/g6JGuChArQUvEaViwcQyAWlxKshUFo+T3jIvT7YqIH+CCQMU5RixPee72j+zSWvxQi1AjTQXswXD5AMqJxwxWc1hCZAtrv/EDg54t6T6+p/zEGeVRFKC2S7+nch8jOww1HKCSHZGMZr0X0FqAoxeR93iwfYiZZOOsx3Ec4FyHUPPIuy33VeFQ5kugeedp3XaQtkevqbROU01W16qsG8Smzf3CstP7hK6KwCcse/uVxU+ghv8QCXiQZ9tW8N17tK6EaA3tF0UEz0Adc6yXdpNATFyil6R9MuktkL0KmxbH7qYxF8Xmvfkc1PfYiqdQvbCaAqmdTgO8CjtkQM8ESmZ7DXNom5AKqS7Rl6W+AZWxKmEDic7R48bpnDAKqS6RnsFThsM7kziJwoHG15ARGtOrTqyU4OJ7OTlQ+AQ1XHhgnRjwoX5p+i885yNWFVt0B2NtiB5eJr03Hee7CBs+1NnG1v4t0HGsilVvtWUgVUnswka3dWG2bUAtnugXHgSpNYgE8e2c39N25dMvblyDSP942apgRkvNDRenW1UWYmKAwbxQHXbEmtWDzA/t3buKo2ZZoWwYyTkQAK35nEAWxJr309UJc2b4OAwIiTWQWouQAjk/OMny+uGP/zXJGRyQXTtKDiTwBJiHELlAKl7YsxZhb+N+vp+TJtn49R0arfYosQ/94kyngraWuEW2sS3H19HQBf/T7D7ELFNBWmBgg293XCsM25f2ahzKlfJo2nX8pFjVvSeCtsY4SuYcPF4iyweQQgMH8tGwtgY4TuYWaAYCFA4aXWM8BfpvHuIONzx5qNedheiETfBhYGCJYCyCbwAVszthIgsDgTOIOFAYJtBWwKIzQ3QLAUIHojtDNAcHMtHp0PWBogOBAgSiN0sRu1FiBSI7Q0QHBRAZEaoZ0BggMBojNCewMEdx9H/fuAAwMERwJEYYSujuNOBIjECB2J7qYCojBCjW8eAfwboRsDBLf/I+TPBxwZIDgUwKcRuryPdCZAYPhhwggOxXZXASmGXOVaF44MEBwK4M8I3RkgwL+3k3f5WZD4swAAAABJRU5ErkJggg==';
  document.head.append(inkDesignTabIcon);
}

// Restore only presentation state captured in the anonymous local reference page.
for (const node of document.querySelectorAll("[data-ink-preview-modal]")) {
  node.removeAttribute("open");
  node.showModal();
}
for (const node of document.querySelectorAll("[data-ink-preview-popover]")) node.showPopover();
for (const node of document.querySelectorAll("[data-ink-scroll-x],[data-ink-scroll-y]")) {
  node.scrollLeft = Number(node.dataset.inkScrollX || 0);
  node.scrollTop = Number(node.dataset.inkScrollY || 0);
}
const focus = document.querySelector("[data-ink-preview-focus]");
if (focus) focus.focus({preventScroll:true, focusVisible:focus.dataset.inkPreviewFocus === "visible"});

// Offline design presentation; no Native runtime dependency.
(async () => {
  const script = src => new Promise((resolve,reject) => {
    const node=document.createElement('script');node.src='../'+src;
    node.onload=resolve;node.onerror=reject;document.body.append(node);
  });
  await Promise.all([script('interaction-data.js'),script('legacy-context.js'),script('branding-view.js')]);
  await window.INK_DESIGN_TEMPLATES_READY;
  await script('interaction.js');
})().catch(error=>console.error('INK design preview initialization failed',error));
