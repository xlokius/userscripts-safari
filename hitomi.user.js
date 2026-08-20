// ==UserScript==
// @name         Hitomi Cascading Reader - Safari
// @namespace    https://hitomi.la/
// @version      1.1.0
// @description  Simple cascading reader for Hitomi.la on Safari Userscripts
// @match        *://hitomi.la/reader/*
// @run-at       document-idle
// @grant        none
// @license      MIT
// ==/UserScript==

(function () {
    'use strict';

    // ============================================================
    // CONFIGURATION
    // ============================================================

    const CONFIG = {

        /*
         * Default reader width.
         *
         * 100 = full width
         * 80  = 80% of the viewport
         * 60  = 60%, etc.
         */

        defaultWidth: 100,

        minWidth: 40,

        maxWidth: 100,

        widthStep: 5,

        gap: 15,

        background: '#000000',

        /*
         * First pages that should load immediately.
         */

        initialLoad: 3,

        /*
         * Distance around viewport used for
         * progressive preloading.
         */

        preloadMargin: '2000px 0px 2000px 0px',

        /*
         * Retry failed image requests.
         */

        retries: 4,

        retryDelay: 1000,

        /*
         * Console logging.
         */

        debug: true,

        storageKey:
            'hitomi-cascade-reader-width'
    };


    // ============================================================
    // LOGGER
    // ============================================================

    function log(...args) {

        if (CONFIG.debug) {

            console.log(
                '[Hitomi Cascading Reader]',
                ...args
            );
        }
    }


    function error(...args) {

        console.error(
            '[Hitomi Cascading Reader]',
            ...args
        );
    }


    // ============================================================
    // STORAGE
    // ============================================================

    const Storage = {

        getWidth() {

            const stored =
                localStorage.getItem(
                    CONFIG.storageKey
                );


            if (stored === null) {

                return CONFIG.defaultWidth;
            }


            const value =
                parseInt(
                    stored,
                    10
                );


            if (
                Number.isNaN(value)
            ) {

                return CONFIG.defaultWidth;
            }


            return Math.min(
                CONFIG.maxWidth,
                Math.max(
                    CONFIG.minWidth,
                    value
                )
            );
        },


        setWidth(value) {

            const width =
                Math.min(
                    CONFIG.maxWidth,
                    Math.max(
                        CONFIG.minWidth,
                        value
                    )
                );


            localStorage.setItem(
                CONFIG.storageKey,
                String(width)
            );


            return width;
        }
    };


    // ============================================================
    // UTILITY
    // ============================================================

    function sleep(ms) {

        return new Promise(
            resolve =>
                setTimeout(
                    resolve,
                    ms
                )
        );
    }


    // ============================================================
    // GET GALLERY ID
    // ============================================================

    function getGalleryId() {

        const match =
            window.location.pathname.match(
                /\/reader\/([0-9]+)(?:\.html)?$/
            );


        if (!match) {

            error(
                'No se pudo obtener el ID de la galería.'
            );

            return null;
        }


        return parseInt(
            match[1],
            10
        );
    }


    // ============================================================
    // WAIT FOR HITOMI
    // ============================================================

    async function waitForGalleryInfo() {

        log(
            'Esperando galleryinfo...'
        );


        for (
            let attempt = 1;
            attempt <= 100;
            attempt++
        ) {

            if (

                window.galleryinfo &&

                Array.isArray(
                    window.galleryinfo.files
                ) &&

                window.galleryinfo.files.length > 0 &&

                typeof
                    window.url_from_url_from_hash ===
                    'function'

            ) {

                log(
                    'galleryinfo encontrado:',
                    window.galleryinfo.files.length,
                    'páginas'
                );

                return true;
            }


            await sleep(250);
        }


        error(
            'Timeout esperando galleryinfo.'
        );


        return false;
    }


    // ============================================================
    // IMAGE URL
    // ============================================================

    function getImageURL(
        galleryId,
        image
    ) {

        /*
         * WebP first.
         */

        if (
            image.haswebp
        ) {

            try {

                const url =
                    window.url_from_url_from_hash(
                        galleryId,
                        image,
                        'webp',
                        'webp'
                    );


                if (url) {

                    return {
                        url,
                        format: 'webp'
                    };
                }

            } catch (e) {

                error(
                    'WebP URL error:',
                    e
                );
            }
        }


        /*
         * AVIF fallback.
         */

        if (
            image.hasavif
        ) {

            try {

                const url =
                    window.url_from_url_from_hash(
                        galleryId,
                        image,
                        'avif',
                        'avif'
                    );


                if (url) {

                    return {
                        url,
                        format: 'avif'
                    };
                }

            } catch (e) {

                error(
                    'AVIF URL error:',
                    e
                );
            }
        }


        /*
         * Original fallback.
         */

        try {

            const extension =
                image.name
                    .split('.')
                    .pop();


            const url =
                window.url_from_url_from_hash(
                    galleryId,
                    image,
                    'images',
                    extension
                );


            if (url) {

                return {
                    url,
                    format: extension
                };
            }

        } catch (e) {

            error(
                'Original URL error:',
                e
            );
        }


        return null;
    }


    // ============================================================
    // DOCUMENT SCROLL
    // ============================================================

    function enableScrolling() {

        const html =
            document.documentElement;

        const body =
            document.body;


        html.style.setProperty(
            'height',
            'auto',
            'important'
        );


        html.style.setProperty(
            'min-height',
            '100%',
            'important'
        );


        html.style.setProperty(
            'overflow-x',
            'hidden',
            'important'
        );


        html.style.setProperty(
            'overflow-y',
            'auto',
            'important'
        );


        body.style.setProperty(
            'height',
            'auto',
            'important'
        );


        body.style.setProperty(
            'min-height',
            '100vh',
            'important'
        );


        body.style.setProperty(
            'overflow-x',
            'hidden',
            'important'
        );


        body.style.setProperty(
            'overflow-y',
            'auto',
            'important'
        );
    }


    // ============================================================
    // HIDE NATIVE READER
    // ============================================================

    function hideNativeReader() {

        const style =
            document.createElement('style');


        style.id =
            'hitomi-cascade-native-hide';


        style.textContent = `

            #comicImages,
            #mobileImages {

                display: none !important;
            }


            .simplePagerNav {

                display: none !important;
            }

        `;


        (
            document.head ||
            document.documentElement
        ).appendChild(style);
    }


    // ============================================================
    // READER CSS
    // ============================================================

    function injectReaderCSS() {

        if (
            document.getElementById(
                'hitomi-cascade-css'
            )
        ) {

            return;
        }


        const style =
            document.createElement(
                'style'
            );


        style.id =
            'hitomi-cascade-css';


        style.textContent = `

            /* ==================================================
               READER CONTAINER
               ================================================== */

            #hitomi-cascade-reader {

                display: flex !important;

                flex-direction: column !important;

                align-items: center !important;

                justify-content: flex-start !important;

                width: 100% !important;

                min-width: 0 !important;

                height: auto !important;

                min-height: 100vh !important;

                margin: 0 auto !important;

                padding: 0 !important;

                overflow: visible !important;

                position: relative !important;

                box-sizing: border-box !important;

                background:
                    ${CONFIG.background} !important;
            }


            /* ==================================================
               VIEWER
               ================================================== */

            #hitomi-cascade-viewer {

                width: ${Storage.getWidth()}% !important;

                max-width: 100vw !important;

                height: auto !important;

                min-height: 100vh !important;

                margin: 0 auto !important;

                padding: 0 !important;

                overflow: visible !important;

                box-sizing: border-box !important;

                background:
                    ${CONFIG.background} !important;
            }


            /* ==================================================
               PAGE
               ================================================== */

            .hitomi-cascade-page {

                display: flex !important;

                flex-direction: column !important;

                align-items: center !important;

                justify-content: flex-start !important;

                position: relative !important;

                width: 100% !important;

                height: auto !important;

                min-height: 150px !important;

                margin: 0 !important;

                padding:
                    ${CONFIG.gap}px
                    0
                    0
                    0 !important;

                box-sizing: border-box !important;

                overflow: visible !important;

                flex-shrink: 0 !important;

                background:
                    ${CONFIG.background} !important;
            }


            /* ==================================================
               IMAGE
               ================================================== */

            .hitomi-cascade-page img {

                display: block !important;

                width: 100% !important;

                height: auto !important;

                max-width: 100% !important;

                max-height: none !important;

                margin: 0 !important;

                padding: 0 !important;

                border: 0 !important;

                outline: 0 !important;

                box-shadow: none !important;

                opacity: 0 !important;

                transition:
                    opacity .15s ease !important;

                user-select: none !important;

                -webkit-user-drag: none !important;
            }


            .hitomi-cascade-page img.loaded {

                opacity: 1 !important;
            }


            /* ==================================================
               LOADING
               ================================================== */

            .hitomi-cascade-loading {

                position: absolute !important;

                top: 50% !important;

                left: 50% !important;

                transform:
                    translate(-50%, -50%) !important;

                color: #999 !important;

                font-family:
                    -apple-system,
                    BlinkMacSystemFont,
                    "Segoe UI",
                    sans-serif !important;

                font-size: 13px !important;

                white-space: nowrap !important;

                pointer-events: none !important;
            }


            /* ==================================================
               ERROR
               ================================================== */

            .hitomi-cascade-error {

                display: flex !important;

                align-items: center !important;

                justify-content: center !important;

                width: 100% !important;

                min-height: 120px !important;

                padding: 20px !important;

                box-sizing: border-box !important;

                color: #ff7070 !important;

                font-family:
                    -apple-system,
                    BlinkMacSystemFont,
                    "Segoe UI",
                    sans-serif !important;

                font-size: 13px !important;

                text-align: center !important;
            }


            /* ==================================================
               TOOLBAR
               ================================================== */

            #hitomi-cascade-toolbar {

                display: flex !important;

                align-items: center !important;

                justify-content: center !important;

                gap: 10px !important;

                width: 100% !important;

                box-sizing: border-box !important;

                padding: 8px 12px !important;

                background:
                    rgba(25,25,25,.96) !important;

                border-bottom:
                    1px solid rgba(255,255,255,.12) !important;

                color: #fff !important;

                font-family:
                    -apple-system,
                    BlinkMacSystemFont,
                    "Segoe UI",
                    sans-serif !important;

                font-size: 12px !important;

                position: relative !important;

                z-index: 1000 !important;
            }


            #hitomi-cascade-toolbar label {

                white-space: nowrap !important;

                color: #ddd !important;
            }


            #hitomi-cascade-width {

                width: 180px !important;

                max-width: 35vw !important;

                cursor: pointer !important;
            }


            #hitomi-cascade-width-value {

                min-width: 42px !important;

                text-align: center !important;

                font-weight: 700 !important;

                color: #fff !important;
            }


            #hitomi-cascade-top {

                border: 0 !important;

                border-radius: 6px !important;

                padding: 5px 9px !important;

                background: #333 !important;

                color: #fff !important;

                cursor: pointer !important;

                font-size: 12px !important;
            }


            /* ==================================================
               MOBILE
               ================================================== */

            @media (max-width: 768px) {

                #hitomi-cascade-viewer {

                    width: 100vw !important;

                }


                #hitomi-cascade-toolbar {

                    position: relative !important;

                    flex-wrap: wrap !important;

                }


                #hitomi-cascade-width {

                    width: min(180px, 50vw) !important;

                }


                .hitomi-cascade-page {

                    width: 100% !important;

                }

            }

        `;


        (
            document.head ||
            document.documentElement
        ).appendChild(style);
    }


    // ============================================================
    // NAVIGATION POSITION
    // ============================================================

    function findNavigation() {

        /*
         * Hitomi normally uses .navbar.
         *
         * The fallbacks make this a little more resilient
         * to changes in the site layout.
         */

        const selectors = [
            '.navbar',
            'header',
            '#navbar'
        ];


        for (
            const selector of selectors
        ) {

            const element =
                document.querySelector(
                    selector
                );


            if (element) {

                return element;
            }
        }


        return null;
    }


    // ============================================================
    // INSERTION POINT
    // ============================================================

    function getInsertionPoint() {

        const navbar =
            findNavigation();


        if (navbar) {

            return {
                element: navbar,
                after: true
            };
        }


        /*
         * Fallback:
         *
         * Insert after any header element.
         */

        const header =
            document.querySelector(
                'header'
            );


        if (header) {

            return {
                element: header,
                after: true
            };
        }


        return {
            element: document.body.firstChild,
            after: false
        };
    }


    // ============================================================
    // HANDLE FIXED NAVBAR
    // ============================================================

    function fixNavbarOverlap(
        navbar
    ) {

        if (!navbar) {

            return;
        }


        const style =
            window.getComputedStyle(
                navbar
            );


        const position =
            style.position;


        /*
         * Normal/static navbar:
         *
         * No correction required because the reader
         * is inserted AFTER it in the document.
         */

        if (
            position !== 'fixed' &&
            position !== 'sticky'
        ) {

            return;
        }


        /*
         * Fixed/sticky navbar:
         *
         * Make sure the reader begins below it.
         */

        const height =
            navbar.getBoundingClientRect()
                .height;


        const reader =
            document.getElementById(
                'hitomi-cascade-reader'
            );


        if (!reader) {

            return;
        }


        reader.style.setProperty(
            'padding-top',
            `${height}px`,
            'important'
        );

    }


    // ============================================================
    // LOADER
    // ============================================================

    function loadImage(
        image,
        url,
        retries = CONFIG.retries
    ) {

        return new Promise(
            resolve => {

                let attempt = 0;


                async function tryLoad() {

                    attempt++;


                    log(
                        'Cargando imagen:',
                        url,
                        'intento:',
                        attempt
                    );


                    image.onload = () => {

                        image.classList.add(
                            'loaded'
                        );


                        resolve(true);
                    };


                    image.onerror =
                        async () => {

                            error(
                                `Error imagen,
                                 intento ${attempt}:`,
                                url
                            );


                            if (
                                attempt <
                                retries
                            ) {

                                await sleep(
                                    CONFIG.retryDelay *
                                    attempt
                                );


                                tryLoad();

                            } else {

                                resolve(false);
                            }
                        };


                    /*
                     * First attempt uses original URL.
                     *
                     * Retries get a cache-busting parameter.
                     */

                    if (
                        attempt === 1
                    ) {

                        image.src =
                            url;

                    } else {

                        const separator =
                            url.includes('?')
                                ? '&'
                                : '?';


                        image.src =
                            url +
                            separator +
                            '_retry=' +
                            Date.now();
                    }
                }


                tryLoad();
            }
        );
    }


    // ============================================================
    // CREATE PAGE
    // ============================================================

    function createPage(
        item,
        total
    ) {

        const page =
            document.createElement(
                'section'
            );


        page.className =
            'hitomi-cascade-page';


        page.dataset.page =
            String(
                item.index + 1
            );


        /*
         * Keep enough height before the image arrives.
         */

        if (
            item.width &&
            item.height
        ) {

            const ratio =
                item.height /
                item.width;


            const viewerWidth =
                (
                    window.innerWidth *
                    Storage.getWidth() /
                    100
                );


            const estimatedHeight =
                viewerWidth *
                ratio;


            page.style.minHeight =
                Math.max(
                    150,
                    Math.round(
                        estimatedHeight
                    )
                ) + 'px';
        }


        /*
         * Loading indicator.
         */

        const loading =
            document.createElement(
                'div'
            );


        loading.className =
            'hitomi-cascade-loading';


        loading.textContent =
            `Cargando ${
                item.index + 1
            } / ${
                total
            }`;


        page.appendChild(
            loading
        );


        /*
         * Image.
         */

        const image =
            document.createElement(
                'img'
            );


        image.alt =
            `Página ${
                item.index + 1
            }`;


        image.decoding =
            'async';


        image.loading =
            item.index <
            CONFIG.initialLoad
                ? 'eager'
                : 'lazy';


        /*
         * Preserve intrinsic dimensions.
         *
         * This also helps Safari reserve space.
         */

        if (
            item.width
        ) {

            image.width =
                item.width;
        }


        if (
            item.height
        ) {

            image.height =
                item.height;
        }


        image.dataset.src =
            item.url;


        page.appendChild(
            image
        );


        /*
         * Prevent page from being permanently
         * treated as loading.
         */

        let started =
            false;


        async function load() {

            if (started) {

                return;
            }


            started = true;


            const success =
                await loadImage(
                    image,
                    item.url
                );


            if (success) {

                loading.remove();

                image.classList.add(
                    'loaded'
                );


                page.style.minHeight =
                    '0';

            } else {

                loading.remove();


                const errorBox =
                    document.createElement(
                        'div'
                    );


                errorBox.className =
                    'hitomi-cascade-error';


                errorBox.textContent =
                    `No se pudo cargar la página ${
                        item.index + 1
                    }.`;

                
                page.appendChild(
                    errorBox
                );
            }
        }


        /*
         * Load first pages immediately.
         */

        if (
            item.index <
            CONFIG.initialLoad
        ) {

            load();
        }


        /*
         * Progressive loading.
         */

        if (
            'IntersectionObserver'
            in window
        ) {

            const observer =
                new IntersectionObserver(
                    entries => {

                        entries.forEach(
                            entry => {

                                if (
                                    entry.isIntersecting
                                ) {

                                    load();

                                    observer.disconnect();
                                }
                            }
                        );

                    },
                    {
                        root: null,

                        rootMargin:
                            CONFIG.preloadMargin,

                        threshold: 0
                    }
                );


            observer.observe(
                image
            );

        } else {

            load();
        }


        return page;
    }


    // ============================================================
    // TOOLBAR
    // ============================================================

    function createToolbar() {

        const toolbar =
            document.createElement(
                'div'
            );


        toolbar.id =
            'hitomi-cascade-toolbar';


        /*
         * Label
         */

        const label =
            document.createElement(
                'label'
            );


        label.textContent =
            'Ancho:';


        /*
         * Slider
         */

        const slider =
            document.createElement(
                'input'
            );


        slider.type =
            'range';


        slider.id =
            'hitomi-cascade-width';


        slider.min =
            String(
                CONFIG.minWidth
            );


        slider.max =
            String(
                CONFIG.maxWidth
            );


        slider.step =
            String(
                CONFIG.widthStep
            );


        slider.value =
            String(
                Storage.getWidth()
            );


        /*
         * Display.
         */

        const value =
            document.createElement(
                'span'
            );


        value.id =
            'hitomi-cascade-width-value';


        value.textContent =
            `${slider.value}%`;


        /*
         * Top button.
         */

        const top =
            document.createElement(
                'button'
            );


        top.id =
            'hitomi-cascade-top';


        top.textContent =
            '↑ Arriba';


        top.onclick =
            () => {

                window.scrollTo({
                    top: 0,
                    behavior: 'smooth'
                });
            };


        /*
         * Width change.
         */

        slider.addEventListener(
            'input',
            () => {

                const width =
                    Storage.setWidth(
                        parseInt(
                            slider.value,
                            10
                        )
                    );


                value.textContent =
                    `${width}%`;


                applyViewerWidth(
                    width
                );
            }
        );


        label.appendChild(
            document.createTextNode(
                ' '
            )
        );


        toolbar.appendChild(
            label
        );


        toolbar.appendChild(
            slider
        );


        toolbar.appendChild(
            value
        );


        toolbar.appendChild(
            top
        );


        return toolbar;
    }


    // ============================================================
    // APPLY WIDTH
    // ============================================================

    function applyViewerWidth(
        width
    ) {

        const viewer =
            document.getElementById(
                'hitomi-cascade-viewer'
            );


        if (!viewer) {

            return;
        }


        /*
         * On small screens, don't make the reader
         * narrower than the viewport.
         */

        if (
            window.innerWidth <=
            768
        ) {

            viewer.style.setProperty(
                'width',
                '100vw',
                'important'
            );

        } else {

            viewer.style.setProperty(
                'width',
                `${width}%`,
                'important'
            );
        }


        /*
         * Recalculate approximate heights for
         * pages which have not loaded yet.
         */

        document
            .querySelectorAll(
                '.hitomi-cascade-page'
            )
            .forEach(
                page => {

                    if (
                        page.querySelector(
                            'img.loaded'
                        )
                    ) {

                        return;
                    }


                    const image =
                        page.querySelector(
                            'img'
                        );


                    const imageWidth =
                        image &&
                        image.naturalWidth
                            ? image.naturalWidth
                            : image.width;


                    const imageHeight =
                        image &&
                        image.naturalHeight
                            ? image.naturalHeight
                            : image.height;


                    if (
                        imageWidth &&
                        imageHeight
                    ) {

                        const viewerWidth =
                            window.innerWidth *
                            (
                                window.innerWidth <=
                                768
                                    ? 100
                                    : width
                            ) /
                            100;


                        const ratio =
                            imageHeight /
                            imageWidth;


                        page.style.minHeight =
                            Math.max(
                                150,
                                viewerWidth *
                                ratio
                            ) + 'px';
                    }
                }
            );
    }


    // ============================================================
    // CREATE READER
    // ============================================================

    function createReader(
        images,
        navbar
    ) {

        /*
         * Remove old copy.
         */

        const old =
            document.getElementById(
                'hitomi-cascade-reader'
            );


        if (old) {

            old.remove();
        }


        /*
         * Main reader.
         */

        const reader =
            document.createElement(
                'main'
            );


        reader.id =
            'hitomi-cascade-reader';


        /*
         * Viewer.
         */

        const viewer =
            document.createElement(
                'div'
            );


        viewer.id =
            'hitomi-cascade-viewer';


        /*
         * Pages.
         */

        images.forEach(
            item => {

                viewer.appendChild(
                    createPage(
                        item,
                        images.length
                    )
                );
            }
        );


        reader.appendChild(
            viewer
        );


        /*
         * Toolbar BEFORE reader content.
         *
         * This makes the width setting easy to access
         * without putting it over Hitomi's navbar.
         */

        const toolbar =
            createToolbar();


        /*
         * We want:
         *
         * NAVBAR
         * ↓
         * TOOLBAR
         * ↓
         * READER
         *
         * So toolbar becomes a sibling before main.
         */

        const insertion =
            getInsertionPoint();


        if (
            insertion.element
        ) {

            if (
                insertion.after
            ) {

                insertion.element.after(
                    toolbar
                );

                toolbar.after(
                    reader
                );

            } else {

                document.body.insertBefore(
                    toolbar,
                    insertion.element
                );

                toolbar.after(
                    reader
                );
            }

        } else {

            document.body.appendChild(
                toolbar
            );

            document.body.appendChild(
                reader
            );
        }


        /*
         * Apply width.
         */

        applyViewerWidth(
            Storage.getWidth()
        );


        /*
         * If navbar is fixed/sticky,
         * avoid overlap.
         */

        requestAnimationFrame(
            () => {

                fixNavbarOverlap(
                    navbar
                );
            }
        );


        /*
         * Recalculate on resize.
         */

        window.addEventListener(
            'resize',
            () => {

                applyViewerWidth(
                    Storage.getWidth()
                );


                fixNavbarOverlap(
                    navbar
                );
            }
        );


        return reader;
    }


    // ============================================================
    // START PAGE
    // ============================================================

    function getStartPage() {

        const match =
            window.location.hash.match(
                /^#([0-9]+)$/
            );


        if (!match) {

            return 1;
        }


        return Math.max(
            1,
            parseInt(
                match[1],
                10
            )
        );
    }


    function scrollToStartPage() {

        const page =
            getStartPage();


        log(
            'Página inicial:',
            page
        );


        /*
         * Wait for layout.
         */

        setTimeout(
            () => {

                const element =
                    document.querySelector(
                        `#hitomi-cascade-reader [data-page="${page}"]`
                    );


                if (!element) {

                    window.scrollTo(
                        0,
                        0
                    );

                    return;
                }


                /*
                 * Use manual offset instead of
                 * scrollIntoView so we don't accidentally
                 * move the whole viewport above the navbar.
                 */

                const navbar =
                    findNavigation();


                let offset =
                    0;


                if (
                    navbar
                ) {

                    const position =
                        window.getComputedStyle(
                            navbar
                        ).position;


                    if (
                        position === 'fixed' ||
                        position === 'sticky'
                    ) {

                        offset =
                            navbar.getBoundingClientRect()
                                .height;
                    }
                }


                const top =
                    element.getBoundingClientRect()
                        .top +
                    window.scrollY -
                    offset;


                window.scrollTo({
                    top:
                        Math.max(
                            0,
                            top
                        ),
                    behavior:
                        'instant'
                });

            },
            400
        );
    }


    // ============================================================
    // MAIN
    // ============================================================

    async function main() {

        /*
         * Only /reader/
         */

        if (
            !window.location.pathname
                .startsWith('/reader/')
        ) {

            return;
        }


        /*
         * Make sure body exists.
         */

        if (
            !document.body
        ) {

            await new Promise(
                resolve => {

                    const observer =
                        new MutationObserver(
                            () => {

                                if (
                                    document.body
                                ) {

                                    observer.disconnect();

                                    resolve();
                                }
                            }
                        );


                    observer.observe(
                        document.documentElement,
                        {
                            childList: true,
                            subtree: true
                        }
                    );
                }
            );
        }


        log(
            'Hitomi Cascading Reader iniciado.'
        );


        const galleryId =
            getGalleryId();


        if (!galleryId) {

            return;
        }


        /*
         * Wait for Hitomi's data.
         */

        const ready =
            await waitForGalleryInfo();


        if (!ready) {

            return;
        }


        /*
         * Build image list.
         */

        const images =
            window.galleryinfo.files
                .map(
                    (image, index) => {

                        const result =
                            getImageURL(
                                galleryId,
                                image
                            );


                        if (!result) {

                            error(
                                'No se pudo generar URL para:',
                                index + 1
                            );

                            return null;
                        }


                        return {

                            index,

                            name:
                                image.name,

                            width:
                                image.width ||
                                null,

                            height:
                                image.height ||
                                null,

                            url:
                                result.url,

                            format:
                                result.format
                        };
                    }
                )
                .filter(Boolean);


        log(
            'Imágenes preparadas:',
            images.length
        );


        if (
            images.length === 0
        ) {

            error(
                'No hay imágenes para mostrar.'
            );

            return;
        }


        /*
         * Enable normal document scrolling.
         */

        enableScrolling();


        /*
         * Hide only Hitomi's actual reader.
         *
         * DO NOT hide navbar.
         */

        hideNativeReader();


        /*
         * Inject CSS.
         */

        injectReaderCSS();


        /*
         * Get navbar before inserting our reader.
         */

        const navbar =
            findNavigation();


        /*
         * Create cascade.
         */

        createReader(
            images,
            navbar
        );


        /*
         * Go to #N.
         */

        scrollToStartPage();


        log(
            'Reader cascada creado:',
            images.length,
            'páginas'
        );


        log(
            'Ancho:',
            Storage.getWidth() + '%'
        );
    }


    // ============================================================
    // HASH CHANGE
    // ============================================================

    window.addEventListener(
        'hashchange',
        () => {

            scrollToStartPage();
        }
    );


    // ============================================================
    // START
    // ============================================================

    main();

})();
