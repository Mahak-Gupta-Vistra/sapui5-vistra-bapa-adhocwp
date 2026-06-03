sap.ui.define([
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/Fragment",
    "sap/m/SearchField",
    "sap/ui/table/Column",
    "sap/m/Column",
    "sap/m/Label",
    "sap/m/Text",
    "sap/m/ColumnListItem"
], function (
    Filter, FilterOperator, Fragment, SearchField,
    UIColumn, MColumn, Label, Text, ColumnListItem
) {
    "use strict";

    return {

        /**
         * Fires on value help request
         * @param {object} oEvent - sap.ui.base.Event
         * @param {object} oVHConfig - Value help config
         * @public
         */
        onValueHelpRequest(oEvent, oVHConfig) {
            // save input ID for setting selected value back in
            this._oViewModel.setProperty("/vhInputID", oEvent.getSource().getId());
            this._oViewModel.setProperty("/vhConfig", oVHConfig);

            const oView = this.getView();
            const oModel = oView.getModel("projectV2");

            if (!this._pValueHelpDialog) {

                this._pValueHelpDialog = Fragment.load({
                    name: "com.vistra.bapa.adhocwp.view.fragments.ValueHelpDialog",
                    controller: this
                }).then((oVHD) => {
                    this._oVHDialog = oVHD;
                    oView.addDependent(oVHD);

                    const oFilterBar = oVHD.getFilterBar();
                    oFilterBar.setBasicSearch(new SearchField({
                        value: "{wizardModel>/vhDialogSearch}",
                        search: this.onVHDialogSearch.bind(this)
                    }));

                    return oVHD;
                });
            }

            this._pValueHelpDialog.then((oVHD) => {
                oVHD.setTitle(oVHConfig.title);
                oVHD.setKey(oVHConfig.key);

                oVHD.getTableAsync().then((oTable) => {
                    const sAgg = oTable.bindRows ? "rows" : "items";
                    oTable.unbindAggregation(sAgg);
                    oTable.setModel(oModel);
                    oTable.removeAllColumns();
                    if (oTable.bindRows) {
                        oTable.addColumn(new UIColumn({ label: new Label({ text: "Description" }), template: new Text({ text: "{Description}" }) }));
                        oTable.addColumn(new UIColumn({ label: new Label({ text: "ID" }), template: new Text({ text: "{PersonExternalID}" }), visible: oVHConfig.displayID }));
                    } else if (oTable.bindItems) {
                        oTable.addColumn(new MColumn({ header: new Label({ text: "Description" }), visible: oVHConfig.displayID }));
                        oTable.addColumn(new MColumn({ header: new Label({ text: "ID" }) }));
                    }

                    oTable.bindAggregation(sAgg, {
                        path: oVHConfig.entitySet,
                        events: {
                            dataReceived: () => oVHD.update()
                        }
                    });
                });

                this.onVHDialogClearFilter();

                oVHD.open();
            });
        },

        /**
         * Fires on value help search
         * @public
         */
        onVHDialogSearch() {
            const sSearchValue = this._oViewModel.getProperty("/vhDialogSearch");
            const oVHConfig = this._oViewModel.getProperty("/vhConfig");
            const aFilters = [];

            if (sSearchValue) {
                const aSearchFilter = [];
                aSearchFilter.push(new Filter("Description", FilterOperator.Contains, sSearchValue));

                if (oVHConfig.displayID) {
                    aSearchFilter.push(new Filter("ID", FilterOperator.Contains, sSearchValue));
                }

                aFilters.push(new Filter({
                    filters: aSearchFilter,
                    and: false
                }));
            }

            this._filterTable(aFilters);
        },

        /**
         * Fires on value help ok
         * @param {object} oEvent - sap.ui.base.Event
         * @public
         */
        onValueHelpOkPress(oEvent) {
            const aToken = oEvent.getParameter("tokens");
            const sID = this._oViewModel.getProperty("/vhInputID");
            const sDesc = aToken[0].getText();

            this.byId(sID).setValue(aToken[0].getKey() || "");
            this.byId(sID).fireChangeEvent();

            // save descriptions for BP
            const oVHConfig = this._oViewModel.getProperty("/vhConfig");
            const oBindingContext = this.byId(sID).getBindingContext();
            if (oVHConfig.title === this.getResourceBundle().getText("PROJECT_MANAGER_LBL")) {
                oBindingContext.setProperty("projectManagerName", sDesc);

                const sProjectPartnerID = oBindingContext.getObject().projectPartnerID;

                if (!sProjectPartnerID || sProjectPartnerID.trim() === "") {
                    oBindingContext.setProperty("projectPartnerID", aToken[0].getKey());
                    oBindingContext.setProperty("projectPartnerName", sDesc);
                }
            } else if (oVHConfig.title === this.getResourceBundle().getText("PROJECT_PARTNER_LBL")) {
                oBindingContext.setProperty("projectPartnerName", sDesc);
                // save BP ID as well
                const iSelectedIndex = oEvent.getSource().getTable().getSelectedIndex();
                const oPartner = oEvent.getSource().getTable().getBinding("rows").getContextByIndex(iSelectedIndex).getObject();
                oBindingContext.setProperty("projectPartnerBusinessPartnerID", oPartner.BusinessPartnerID);
            }

            this._oVHDialog.close();
        },

        /**
         * Fires on value help cancel
         * @public
         */
        onValueHelpCancelPress() {
            this._oVHDialog.close();
        },

        /**
         * Fires on value help filter clear
         * @public
         */
        onVHDialogClearFilter() {
            this._oViewModel.setProperty("/vhDialogSearch", "");

            // set any default filters
            const aFilters = [];
            const oVHD = this._oVHDialog;

            oVHD.getTableAsync().then((oTable) => {
                const oBinding = oTable.getBinding(oTable.bindRows ? "rows" : "items");
                if (oBinding) {
                    oBinding.filter(aFilters);
                    oBinding.refresh();
                }
            });
        },

        /**
         * Filter value help table
         * @param {Array} aFilters - Array of filters
         * @private
         */
        _filterTable(aFilters) {
            const oVHD = this._oVHDialog;

            oVHD.getTableAsync().then((oTable) => {
                const oBinding = oTable.getBinding(oTable.bindRows ? "rows" : "items");
                oBinding.filter(aFilters);
                oVHD.update();
            });
        }
    };
});
