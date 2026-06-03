sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "com/vistra/bapa/adhocwp/utils/Constants",
    "com/vistra/bapa/adhocwp/utils/Formatter",
    "sap/ui/core/UIComponent",
    "com/vistra/bapa/adhocwp/utils/API",
    "com/vistra/bapa/adhocwp/utils/ExcelUpload",
    "com/vistra/bapa/adhocwp/utils/Export",
    "sap/m/MessageBox",
    "com/vistra/bapa/adhocwp/utils/ValueHelp",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, Constants, Formatter, UIComponent, API, ExcelUpload, Export, MessageBox, ValueHelp, Filter, FilterOperator) {
    "use strict";

    return Controller.extend("com.vistra.bapa.adhocwp.controller.BaseController", $.extend(false, API, ExcelUpload, Export, ValueHelp, {
        /* =========================================================== */
        /* Attributes and Class Constants*/
        /* =========================================================== */
        constants: Constants,
        formatter: Formatter,
        excelUpload: ExcelUpload,

        /* =========================================================== */
        /* ==================== PUBLIC METHODS ======================= */
        /* =========================================================== */

        /**
         * Convenience method for accessing the router.
         * @public
         * @returns {sap.ui.core.routing.Router} the router for this component
         */
        getRouter() {
            return UIComponent.getRouterFor(this);
        },

        /**
         * Convenience method for getting the view model by name.
         * @public
         * @param {string} [sName] the model name
         * @returns {sap.ui.model.Model} the model instance
         */
        getModel(sName) {
            return this.getView().getModel(sName);
        },

        /**
         * Convenience method for setting the view model.
         * @public
         * @param {sap.ui.model.Model} oModel the model instance
         * @param {string} sName the model name
         * @returns {sap.ui.mvc.View} the view instance
         */
        setModel(oModel, sName) {
            return this.getView().setModel(oModel, sName);
        },

        /**
         * Getter for the resource bundle.
         * @public
         * @returns {sap.ui.model.resource.ResourceModel} the resourceModel of the component
         */
        getResourceBundle() {
            return this.getOwnerComponent().getModel("i18n").getResourceBundle();
        },

        /**
         * Handle submit error
         * @param {object} oError - Error
         * @private
         */
        _handleSubmitError(oError) {
            try {
                const sMsg = JSON.parse(JSON.stringify(oError)).error.message;
                MessageBox.error(sMsg.replaceAll(";", "\r\n"));
            } catch (oErrorMsg) {
                MessageBox.error(oError.toString());
            }

            this._oViewModel.setProperty("/pageBusy", false);
        },

        /**
        * Get value helps for showing desc
        * @param {string} sEntitySet - Entity set to fetch
        * @private
        */
        _getVH(sEntitySet) {
            const aVH = this.getOwnerComponent().getModel("vhModel").getProperty(`/${sEntitySet}`);
            if (aVH?.length > 0) {
                return; // no need to re-fetch
            }

            this.getEntitySet(sEntitySet).then(aData => {
                if (aData.length === 0) {
                    return;
                }

                this.getOwnerComponent().getModel("vhModel").setProperty(`/${sEntitySet}`, aData);
                this.getOwnerComponent().getModel("vhModel").refresh(true);
            });
        },

        /**
        * Show generic error message
        * @param {object} oError - Unexpected error
        * @param {string} sErrMsg - Custom error message
        * @private
        */
        _handleError(oError, sErrMsg) {
            this._oViewModel.setProperty("/pageBusy", false);

            if (oError?.status === this.constants.HTTP_STATUS_CODES.ERROR && oError?.message) {
                MessageBox.error(oError.message);
            } else {
                MessageBox.error(sErrMsg || this.getResourceBundle().getText("ERROR_MSG"));
            }
        },

        /**
         * Fires on customer suggest
         * @param {object} oEvent - sap.ui.base.Event
         * @public
         */
        onSuggestCustomer(oEvent) {
            const sValue = oEvent.getParameter("suggestValue");

            const aFilters = [
                new Filter("Description", FilterOperator.Contains, sValue)
            ];

            if (sValue.length <= 10) {
                aFilters.push(new Filter("ID", FilterOperator.Contains, sValue));
            }

            const oFilter = new Filter({
                filters: aFilters,
                and: false
            });

            const oBinding = oEvent.getSource().getBinding("suggestionItems");
            oBinding.filter(oFilter);
        }
    }));
});
