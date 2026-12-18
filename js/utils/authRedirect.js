const DEFAULT_RETURN_URL = '/index.html';

export function getCurrentReturnUrl() {
    return window.location.pathname +
        window.location.search +
        window.location.hash;
}

export function getSafeReturnUrl(value) {
    if (!value) return DEFAULT_RETURN_URL;

    try {
        const url = new URL(value, window.location.origin);

        if (url.origin !== window.location.origin) {
            return DEFAULT_RETURN_URL;
        }

        if (/\/(login|register)\.html$/i.test(url.pathname)) {
            return DEFAULT_RETURN_URL;
        }

        if (/\/(admin|staff)\//i.test(url.pathname)) {
            return DEFAULT_RETURN_URL;
        }

        return url.pathname + url.search + url.hash;
    } catch {
        return DEFAULT_RETURN_URL;
    }
}

export function buildAuthUrl(page, returnUrl) {
    const target = getSafeReturnUrl(
        returnUrl || getCurrentReturnUrl()
    );

    return `${page}?returnUrl=${encodeURIComponent(target)}`;
}

export function getReturnUrlFromQuery() {
    const params = new URLSearchParams(window.location.search);

    return getSafeReturnUrl(
        params.get('returnUrl') || params.get('redirect')
    );
}