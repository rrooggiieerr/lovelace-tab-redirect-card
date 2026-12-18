class TabRedirectCard extends HTMLElement {
	set hass(hass) {
		this.style.display = 'none';
		this._hass = hass;
		this._schedule();
	}

	_schedule() {
		if(this._pending) { return; }
		this._pending = true;
		const tryRun = (attempt) => {
			// Dashboard still loading: wait and try again.
			if (document.getElementById('ha-launch-screen') || !this._getTabs()) {
				if (attempt < 100) { // give up after ~20 s
					setTimeout(() => tryRun(attempt + 1), 200);
				} else {
					this._pending = false;
				}
				return;
			}
			this._pending = false;
			this._run(this._hass);
		};
		tryRun(0);
	}

	_getUiRoot() {
		const homeAssistant = document.querySelector('home-assistant');
		const main = homeAssistant && homeAssistant.shadowRoot && homeAssistant.shadowRoot.querySelector('home-assistant-main');
		const root = main && main.shadowRoot;
		const panel = root && root.querySelector('ha-panel-lovelace');
		const uiRoot = panel && panel.shadowRoot && panel.shadowRoot.querySelector('hui-root');
		return uiRoot && uiRoot.shadowRoot ? uiRoot : null;
	}

	_getTabs() {
		const uiRoot = this._getUiRoot();
		const tabs = uiRoot && uiRoot.shadowRoot.querySelector('ha-tab-group');
		return tabs && tabs.tabs && tabs.tabs.length ? tabs.tabs : null;
	}

	_run(hass) {
		const uiRoot = this._getUiRoot();
		if(!uiRoot || !hass) { return; }
		if(uiRoot.shadowRoot.querySelector('.edit-mode')) { return; }
		const tabList = this._getTabs();
		if(!tabList) { return; }

		const userConfigs = this.config.redirect.filter((item) => !item.user || item.user === hass.user.name);
		userConfigs.forEach((config) => {
			const entity = hass.states[config.entity_id];
			if (!entity) { return; }
			const state = entity.state;

			const keyId = `${config.user ?? "any"}-${config.entity_id}`;

			const lastSeenStateKey = `TabRedirectCard-LastSeenState-${keyId}`;
			const lastRedirectKey = `TabRedirectCard-LastRedirect-${keyId}`;

			// if previous recorded state is different, remove cache
			if(state !== sessionStorage.getItem(lastSeenStateKey)) {
				sessionStorage.removeItem(lastRedirectKey);
			}
			sessionStorage.setItem(lastSeenStateKey, state);

			// if we should redirect and cache is empty
			if(state === config.entity_state && (config.force === true || !sessionStorage.getItem(lastRedirectKey))) {
				sessionStorage.setItem(lastRedirectKey, 'true');
				const tab = tabList[config.redirect_to_tab_index];
				if (tab) { tab.click(); }
			}
		});
	}



	setConfig(config) {
		if (!config.redirect || !Array.isArray(config.redirect) || config.redirect.length === 0) {
			throw new Error('You need to define a redirect (array)');
		}
		config.redirect.forEach((redirect) => {
			if(!redirect) {
				throw new Error('You need to define a redirect (array)');
			}
			if(redirect.user && typeof redirect.user !== 'string') {
				throw new Error('The type of user is not string');
			}
			if(redirect.force && typeof redirect.force !== 'boolean') {
				throw new Error('The type of force is not boolean');
			}
			if(!redirect.entity_id || typeof redirect.entity_id !== 'string') {
				throw new Error('You need to define entity_id (string)');
			}
			if(!redirect.entity_state) {
				throw new Error('You need to define entity_state');
			}
			if(redirect.redirect_to_tab_index === undefined || typeof redirect.redirect_to_tab_index !== 'number' || !Number.isInteger(redirect.redirect_to_tab_index)) {
				throw new Error('You need to define redirect_to_tab_index (integer, starting from 0)');
			}
		});
		this.config = config;
	}
}

if (!customElements.get('tab-redirect-card')) {
	customElements.define('tab-redirect-card', TabRedirectCard);
}
