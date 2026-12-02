// Match Nehr's API.Bible FUMS view-reporting behaviour.

type FumsWindow = Window & {
  fumsData?: IArguments[];
  fums?: (...args: string[]) => void;
};

let initialised = false;

export function reportScriptureView(token: string | undefined) {
  if (!token?.trim() || typeof window === 'undefined') return;

  const win = window as FumsWindow;

  if (!initialised) {
    win.fumsData = win.fumsData || [];

    win.fums = win.fums || function () {
      win.fumsData?.push(arguments);
    };

    const script = document.createElement('script');
    script.src = 'https://pkg.api.bible/fumsV3.min.js';
    script.async = true;
    script.onerror = () => {
      console.warn('[Daily Light] FUMS tracker could not load.');
    };

    document.head.appendChild(script);
    initialised = true;
  }

  win.fums?.('trackView', token);
}
