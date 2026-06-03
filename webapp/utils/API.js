sap.ui.define(["com/vistra/bapa/adhocwp/utils/Constants"], function (Constants) {
    "use strict";
    return {

        /**
         * Get entity set
         * @param {string} sEntity - Entity set to read
         * @param {Array} aSorters - Sorters
         * @param {Array} aFilters - Filters
         * @param {object} oParams - Parameters
         * @returns {object} - Promise Data from SAP
         * @private
         */
        getEntitySet(sEntity, aSorters = [], aFilters = [], oParams = {}) {
            return new Promise((resolve, reject) => {
                const oListContext = this.getOwnerComponent().getModel().bindList(`/${sEntity}`, undefined, aSorters, aFilters, oParams);

                oListContext.requestContexts().then(aContexts => {
                    const aData = aContexts.map((oContext) => { return { ...oContext.getObject(), context: oContext }; });
                    resolve(aData);
                }).catch(error => {
                    reject(error);
                });
            });
        },

        /**
         * Execute action
         * @param {object} oPayload - Payload
         * @param {string} sAction - Action
         * @returns {object} - Promise
         * @public
         */
        executeAction(oPayload, sAction) {
            return new Promise((resolve, reject) => {
                const oAction = this.getModel().bindContext(`/${sAction}`);

                Object.entries(oPayload).forEach(([sKey, sValue]) => {
                    oAction.setParameter(sKey, sValue);
                });

                oAction.execute().then(() => {
                    const oResults = oAction.getBoundContext().getObject();
                    resolve(oResults);
                }).catch(oError => {
                    reject(oError);
                });
            });
        },

        /**
        * Fetch data from URL
        * @param {string} sPath - Path to read
        * @returns {object} - Data from SAP
        * @public
        */
        fetchData(sPath) {
            return new Promise((resolve, reject) => {
                $.ajax({
                    url: sPath,
                    type: "GET",
                    dataType: "json",
                    success: oData => {
                        resolve(oData?.d?.results || []);
                    },
                    error: oError => {
                        reject(oError);
                    }
                });
            });
        }
    };
});
