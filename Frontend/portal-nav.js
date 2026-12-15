/**
 * LeadGreen Fellowship — V2 Universal Portal Navigation Controller
 * Accessible mobile off-canvas drawer for all pages using .portal-nav
 */
(function () {
    const MENU_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="3" y1="7" x2="21" y2="7"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="17" x2="21" y2="17"/></svg>';
    const CLOSE_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>';
    const ROSETTE_SVG = '<svg width="26" height="26" viewBox="0 0 512 512" fill="#10664F" aria-hidden="true"><polygon points="194,42 260,85 197,185 131,87"/><polygon points="262,158 288,48 365,62 378,136"/><polygon points="64,142 141,134 167,249 52,221"/><polygon points="326,194 422,133 471,195 422,258"/><polygon points="40,312 91,251 190,312 92,378"/><polygon points="344,261 461,285 446,365 369,374"/><polygon points="253,419 313,320 378,421 320,469"/><polygon points="131,366 250,344 223,459 146,446"/></svg>';

    function initPortalNav() {
        const portalNav = document.querySelector('.portal-nav');
        if (!portalNav) return;

        const navInner = portalNav.querySelector('.nav-inner');
        const navActions = portalNav.querySelector('.nav-actions');
        if (!navInner || !navActions) return;

        const navLinks = navActions.querySelectorAll('a[href], .nav-link, .nav-cta-pill, .nav-btn-studio, .btn-action-primary, .btn-action-outline, .btn-solid-primary');
        const needsDrawer = navLinks.length >= 2;

        if (needsDrawer && !navInner.querySelector('.portal-nav-toggle')) {
            const toggleBtn = document.createElement('button');
            toggleBtn.className = 'portal-nav-toggle';
            toggleBtn.setAttribute('type', 'button');
            toggleBtn.setAttribute('aria-label', 'Toggle navigation menu');
            toggleBtn.setAttribute('aria-expanded', 'false');
            toggleBtn.innerHTML = MENU_SVG;
            navInner.appendChild(toggleBtn);

            let backdrop = document.querySelector('.portal-nav-backdrop');
            if (!backdrop) {
                backdrop = document.createElement('div');
                backdrop.className = 'portal-nav-backdrop';
                document.body.appendChild(backdrop);
            }

            if (!navActions.querySelector('.nav-drawer-header')) {
                const drawerHeader = document.createElement('div');
                drawerHeader.className = 'nav-drawer-header';
                drawerHeader.innerHTML = `
                    <div class="drawer-brand">
                        ${ROSETTE_SVG}
                        <span>LeadGreen Fellowship</span>
                    </div>
                    <button class="drawer-close-btn" type="button" aria-label="Close navigation menu">
                        ${CLOSE_SVG}
                    </button>
                `;
                navActions.prepend(drawerHeader);

                const closeBtn = drawerHeader.querySelector('.drawer-close-btn');
                if (closeBtn) {
                    closeBtn.addEventListener('click', closeMenu);
                }
            }

            function openMenu() {
                navActions.classList.add('portal-nav-open');
                backdrop.classList.add('active');
                document.body.classList.add('portal-nav-locked');
                toggleBtn.setAttribute('aria-expanded', 'true');
                toggleBtn.innerHTML = CLOSE_SVG;
            }

            function closeMenu() {
                navActions.classList.remove('portal-nav-open');
                backdrop.classList.remove('active');
                document.body.classList.remove('portal-nav-locked');
                toggleBtn.setAttribute('aria-expanded', 'false');
                toggleBtn.innerHTML = MENU_SVG;
            }

            function toggleMenu() {
                if (navActions.classList.contains('portal-nav-open')) {
                    closeMenu();
                } else {
                    openMenu();
                }
            }

            toggleBtn.addEventListener('click', toggleMenu);
            backdrop.addEventListener('click', closeMenu);

            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' && navActions.classList.contains('portal-nav-open')) {
                    closeMenu();
                }
            });

            navActions.querySelectorAll('.nav-link, a').forEach(function (link) {
                link.addEventListener('click', function () {
                    if (window.innerWidth <= 820) {
                        closeMenu();
                    }
                });
            });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPortalNav);
    } else {
        initPortalNav();
    }
})();
