sap.ui.define([
    "com/vistra/bapa/adhocwp/controller/BaseController",
    "com/vistra/bapa/adhocwp/model/models",
    "sap/f/library",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], (BaseController, models, sapFLib, MessageToast, MessageBox, Filter, FilterOperator) => {
    "use strict";

    return BaseController.extend("com.vistra.bapa.adhocwp.controller.Detail", {

        /* =========================================================== */
        /* ==================== LIFECYCLE METHODS ==================== */
        /* =========================================================== */

        /**
         * Called when a controller is instantiated and its View controls (if available) are already created.
         * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
         */
        onInit() {
            const oComponent = this.getOwnerComponent();
            oComponent.setModel(models.createDetailModel(), "detailModel");
            this._oViewModel = oComponent.getModel("detailModel");

            // Use the adhoc OData V2 model (/odata/v2/api/v1/adhocwp/) as the view's
            // default model so the page's relative bindings resolve against S4Projects.
            this.getView().setModel(oComponent.getModel("adhocwp1"));

            this._getFieldDescriptions();

            oComponent.getRouter().getRoute(this.constants.ROUTES.DETAIL).attachPatternMatched(this._onRouteMatched, this);
        },

        /* =========================================================== */
        /* ==================== PUBLIC METHODS ======================= */
        /* =========================================================== */

        /**
         * Fires on close mid column
         * @public
         */
        onCloseMidColumn() {
            this._oViewModel.setProperty("/layout", sapFLib.LayoutType.OneColumn);
        },

        /**
         * Fires on work package table update finished
         * Set count in table title
         * @param {object} oEvent - sap.ui.base.Event
         * @public
         */
        onWorkPackagesListUpdateFinished(oEvent) {
            const iCount = oEvent.getParameter("total");
            this._oViewModel.setProperty("/workPackageTableTitle", this.getResourceBundle().getText("WORK_PACKAGE_TABLE_TITLE", iCount ? [iCount] : ["0"]));
            this._oViewModel.refresh(true);
        },

        /**
         * Fires on work package item press
         * Bind mid column to work package data
         * @param {object} oEvent - sap.ui.base.Event
         * @public
         */
        onWorkPackagePress(oEvent) {
            this._oViewModel.setProperty("/pageBusy", true);
            if (!this._oMiddleColumn) {
                this._oMiddleColumn = this.loadFragment({
                    name: "com.vistra.bapa.adhocwp.view.fragments.detail.WorkPackageDetail"
                });
            }
            this._oMiddleColumn.then(oFragment => {
                const oContext = oEvent.getParameter("listItem").getBindingContext();

                // Bind against the adhoc OData V2 model (default model), relative to the
                // S4Projects(...)/workPackages context of the pressed item.
                this.byId("idWorkPackageDetailPage").bindElement({
                    path: oContext.getPath(),
                    events: {
                        dataReceived: () => {
                            this._setPricingFilters();
                            this.filterBillingItems();
                            this._oViewModel.setProperty("/pageBusy", false);
                        }
                    }
                });

                this.byId("idDetailFlexibleColumnLayout").addMidColumnPage(oFragment);
                this._oViewModel.setProperty("/layout", sapFLib.LayoutType.TwoColumnsMidExpanded);
                this._oViewModel.setProperty("/pageBusy", false);
            });
        },

        /**
         * Fires on approve button press
         * @public
         */
        onApprove() {
            MessageBox.confirm(this.getResourceBundle().getText("APPROVE_CONFIRM_MSG"), {
                onClose: (sAction) => {
                    if (sAction === MessageBox.Action.OK) {
                        this._approveProject();
                    }
                }
            });
        },

        /**
         * Fires on reject button press
         * @public
         */
        onReject() {
            // clear previous comments
            this._oViewModel.setProperty("/rejectComment", "");

            if (!this._oRejectDialog) {
                this._oRejectDialog = this.loadFragment({
                    name: "com.vistra.bapa.adhocwp.view.fragments.detail.RejectDialog"
                });
            }

            this._oRejectDialog.then(oDialog => {
                this.getView().addDependent(oDialog);
                oDialog.open();
            });
        },

        /**
         * Fires on reject cancel
         * @public
         */
        onRejectCancel() {
            this._oRejectDialog.then(oDialog => {
                oDialog.close();
            });
        },

        /**
         * Fires on reject confirm
         * @public
         */
        onRejectConfirm() {
            try {
                this._oViewModel.setProperty("/pageBusy", true);
                const oProject = this.getView().getBindingContext().getObject();
                const oPayload = {
                    opportunityID: oProject.opportunityID,
                    projectID: oProject.projectID,
                    rejectComment: this._oViewModel.getProperty("/rejectComment")
                };

                const oPromise = this.executeAction(oPayload, this.constants.APIS.REJECT_ACTION);
                oPromise.then(() => {
                    this.getView().getBindingContext().refresh();
                    this.onRejectCancel();
                    MessageToast.show(this.getResourceBundle().getText("REJECT_SUCCESS_MSG"));
                    this._oViewModel.setProperty("/pageBusy", false);
                });

                oPromise.catch(oError => {
                    this._handleError(oError, this.getResourceBundle().getText("REJECT_ERR_MSG"));
                });
            } catch (oError) {
                this._handleError(oError);
            }
        },

        /**
         * Fires on icon tab bar select
         * @public
         */
        onIconTabBarSelect() {
            const sSelectedTab = this._oViewModel.getProperty("/iconTabKey");

            if (sSelectedTab === this.constants.ICON_TAB_KEYS.WORK_PACKAGES) {
                const oBindingItems = this._getWorkPackageList().getBinding("items");
                if (!oBindingItems) {
                    return;
                }

                // S4Projects has no transactionType, so only apply the transaction-type
                // filter when the bound object actually carries one; otherwise show all.
                const sTransactionType = this.getView().getBindingContext()?.getObject()?.transactionType;

                if (sTransactionType && sTransactionType !== this.constants.TRANSACTION_TYPES.NEW.KEY && sTransactionType !== this.constants.TRANSACTION_TYPES.CHANGE.KEY && sTransactionType !== this.constants.TRANSACTION_TYPES.UPSELL_CDM.KEY) {
                    oBindingItems.filter(new Filter("transactionType", FilterOperator.EQ, sTransactionType));
                } else {
                    oBindingItems.filter();
                }
            }
        },

        /**
         * Fires on work package search
         * @param {object} oEvent - sap.ui.base.Event
         * @public
         */
        onSearchWorkPackage(oEvent) {
            const sQuery = oEvent.getSource().getValue();
            const oList = this._getWorkPackageList();
            const oBinding = oList.getBinding("items");

            const oFilter = new Filter({
                filters: [
                    new Filter("workPackageName", FilterOperator.Contains, sQuery),
                    new Filter("workPackageID", FilterOperator.Contains, sQuery)
                ],
                and: false
            });

            oBinding.filter(oFilter);
        },

        /**
         * Filter billing items
         * @public
         */
        filterBillingItems() {
            const oTable = this.byId("idServiceDatesDetailTable");
            const bShowInvoiced = this._oViewModel.getProperty("/showInvoiced");

            if (bShowInvoiced) {
                oTable.getBinding("items").filter();
            } else {
                oTable.getBinding("items").filter(new Filter("processingStatus", FilterOperator.NE, this.constants.PROCESSING_STATUSES.INVOICED.KEY));
            }
        },

        /* =========================================================== */
        /* ==================== PRIVATE METHODS ====================== */
        /* =========================================================== */

        /**
         * Fires on route matched
         * @param {object} oEvent - sap.ui.base.Event
         * @private
         */
        _onRouteMatched(oEvent) {
            // reset WP column layout
            this._oViewModel.setProperty("/layout", sapFLib.LayoutType.OneColumn);

            // clear previous work package selection
            this._getWorkPackageList().removeSelections();

            const oArgs = oEvent.getParameter("arguments");
            // const oArgs.projectID='FORESCOUTTE01';

            // Read the S4 project from the adhoc OData V2 service:
            // /odata/v2/api/v1/adhocwp/S4Projects('<projectID>')
            const oModel = this.getView().getModel();
            const sPath = oModel.createKey("/S4Projects", { projectID: oArgs.projectID });

            this._oViewModel.setProperty("/pageBusy", true);
            this.getView().bindElement({
                path: sPath,
                events: {
                    dataRequested: () => {
                        this._oViewModel.setProperty("/pageBusy", true);
                    },
                    dataReceived: () => {
                        this._oViewModel.setProperty("/pageBusy", false);
                    }
                }
            });

            // get logged in user info
            const sEmail = sap?.ushell?.Container.getService("UserInfo").getEmail();
            this._oViewModel.setProperty("/loggedInUser", sEmail);
        },

        /**
         * Approve project
         * @private
         */
        _approveProject() {
            try {
                this._oViewModel.setProperty("/pageBusy", true);
                const oProject = this.getView().getBindingContext().getObject();
                const oPayload = {
                    opportunityID: oProject.opportunityID,
                    projectID: oProject.projectID,
                    transactionType: oProject.transactionType
                };

                const oPromise = this.executeAction(oPayload, this.constants.APIS.APPROVE_ACTION);
                oPromise.then(() => {
                    this.getView().getBindingContext().refresh();
                    MessageToast.show(this.getResourceBundle().getText("APPROVE_SUCCESS_MSG"));
                    this._oViewModel.setProperty("/pageBusy", false);
                });

                oPromise.catch(oError => {
                    this._handleError(oError, this.getResourceBundle().getText("APPROVE_ERR_MSG"));
                });
            } catch (oError) {
                this._handleError(oError);
            }
        },

        /**
         * Set pricing filters
         * @private
         */
        _setPricingFilters() {
            const oPricingTypes = this.constants.PRICING_TYPES;

            this.byId("idBaseDetailVBox").getBinding("items").filter(new Filter("pricingType", FilterOperator.EQ, oPricingTypes.BASE));
            this.byId("idStaticDetailVBox").getBinding("items").filter(new Filter("pricingType", FilterOperator.EQ, oPricingTypes.STATIC));
            this.byId("idUsageDetailTable").getBinding("items").filter(new Filter("pricingType", FilterOperator.EQ, oPricingTypes.TIER));
        },

        /**
         * Get work package list control
         * @returns {object} - sap.m.List
         * @private
         */
        _getWorkPackageList() {
            return this.byId("idWorkPackagesTable");
        },

        /**
         * Get descriptions for fields
         * @private
         */
        _getFieldDescriptions() {
            this._getVH(this.constants.APIS.CPI_RPI_VH);
            this._getVH(this.constants.APIS.CLOSURE_REASON_VH);
        }
    });
});
