sap.ui.define([
    "sap/ui/core/UIComponent",
    "com/vistra/bapa/adhocwp/model/models"
], (UIComponent, models) => {
    "use strict";

    return UIComponent.extend("com.vistra.bapa.adhocwp.Component", {
        metadata: {
            manifest: "json",
            interfaces: [
                "sap.ui.core.IAsyncContentCreation"
            ]
        },

        init() {

            // call the base component's init function
            UIComponent.prototype.init.apply(this, arguments);

            // Load XLSX library globally to avoid CSP issues
            // This is done via script tag instead of sap.ui.define to prevent unsafe-eval errors
            this._loadXLSXLibrary();

            // set the device model
            this.setModel(models.createDeviceModel(), "device");
            this.setModel(models.createDashboardModel(), "dashboardModel");
            this.setModel(models.createConstantsModel(), "constants");
            this.setModel(models.createVHModel(), "vhModel");

            // enable routing
            this.getRouter().initialize();
        },

        _loadXLSXLibrary() {
            // Check if XLSX is already loaded
            if (window.XLSX) {
                return;
            }

            // Load the XLSX library via script tag to avoid CSP unsafe-eval issues
            const script = document.createElement("script");
            script.src = sap.ui.require.toUrl("com/vistra/bapa/adhocwp/libs/xlsx.full.min.js");
            script.async = false; // Ensure synchronous loading
            document.head.appendChild(script);
        }
    });
});