// Added WP:Mahak 2026-04-28 : New Workpackage controller for Create WP flow
sap.ui.define([
    "com/vistra/bapa/adhocwp/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/ui/core/format/DateFormat",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], (BaseController, JSONModel, MessageBox, DateFormat, Filter, FilterOperator) => {
    "use strict";

    // Added WP:Mahak 2026-04-28 : Mandatory field definitions — key = model property, id = control ID, labelKey = i18n key
    const aMandatoryFields = [
        { key: "workPackageName",            labelKey: "WP_NAME_LBL",           id: "idWPNameInput" },
        { key: "startDate",                  labelKey: "WP_START_DATE_LBL",     id: "idWPStartDatePicker" },
        { key: "endDate",                    labelKey: "WP_END_DATE_LBL",       id: "idWPEndDatePicker" },
        { key: "workPackageType",            labelKey: "WP_TYPE_LBL",           id: "idWPTypeInput" },
        { key: "contractType",               labelKey: "CONTRACT_TYPE_LBL",     id: "idWPContractTypeSelect" },
        { key: "productID",                  labelKey: "PRODUCT_ID_LBL",        id: "idWPProductIDInput" },
        { key: "productDescription",         labelKey: "PRODUCT_DESC_LBL",      id: "idWPProductDescInput" },
        { key: "profitCenter",               labelKey: "PROFIT_CENTER_LBL",     id: "idWPProfitCenterInput" },
        { key: "amountToBeBilled",           labelKey: "BILLED_AMT_LBL",        id: "idWPAmountInput" },
        { key: "discountPercentage",         labelKey: "DISCOUNT_PERCENT_LBL",  id: "idWPDiscountInput" },
        { key: "acv",                        labelKey: "ACV_LBL",               id: "idWPACVInput" },
        { key: "overrideBillingCombination", labelKey: "OVERRIDE_BILLING_LBL",  id: "idWPOverrideBillingComboBox" },
        { key: "bridgeCategory",             labelKey: "BRIDGE_CATEGORY_LBL",   id: "idWPBridgeCategoryInput" },
        { key: "firstBillingDate",           labelKey: "FIRST_BILLING_DATE_LBL",id: "idWPFirstBillingDatePicker" }
    ];

    return BaseController.extend("com.vistra.bapa.adhocwp.controller.Workpackage", {

        /* =========================================================== */
        /* ==================== LIFECYCLE METHODS ==================== */
        /* =========================================================== */

        onInit() {
            const oModel = new JSONModel({
                pageBusy: false,
                workPackageName: "",
                workPackageDescription: "",
                startDate: null,
                endDate: null,
                workPackageType: "",
                contractType: this.constants.CONTRACT_TYPES_LIST[0].KEY,
                productID: "",
                productDescription: "",
                profitCenter: "",
                amountToBeBilled: "",
                wbsElement: "",
                discountPercentage: "",
                acv: "",
                overrideBillingCombination: "",
                timeRecordingBlocked: false,
                activityAllocationBlocked: false,
                concurExpensePostingBlocked: false,
                purchasingBlocked: false,
                otherExpensePostingBlocked: false,
                bridgeCategory: "",
                affiliateIndicator: false,
                affiliatePRNo: "",
                billingFrequency: "",
                firstBillingDate: "",
                subsequentBillingDate: "",
                billingPlan: [
                    { billingDueDate: "", processingStatus: "Open" },
                    { billingDueDate: "", processingStatus: "Open" }
                ],
                workPackageResources: []
            });

            this.getView().setModel(oModel, "workpackageModel");

            this.getOwnerComponent().getRouter()
                .getRoute(this.constants.ROUTES.WORKPACKAGE)
                .attachPatternMatched(this._onRouteMatched, this);
        },

        /* =========================================================== */
        /* ==================== PUBLIC METHODS ======================= */
        /* =========================================================== */

        /**
         * Navigates back to the Dashboard
         * @public
         */
        onCancel() {
            this._clearValidationStates();
            this.getRouter().navTo(this.constants.ROUTES.DASHBOARD);
        },

        /**
         * Shows a confirmation dialog before deleting the draft work package
         * @public
         */
        onDeleteDraft() {
            MessageBox.confirm(this.getResourceBundle().getText("DELETE_CONFIRM_MSG"), {
                onClose: (sAction) => {
                    if (sAction === MessageBox.Action.OK) {
                        this._deleteDraft();
                    }
                }
            });
        },

        // Added WP:Mahak 2026-04-29
        /**
         * Fires on start or end date picker change.
         * Immediately validates the selected date against the project date range
         * and sets Error / None valueState inline — no MessageBox.
         * @param {sap.ui.base.Event} oEvent - DatePicker change event
         * @public
         */
        onWPDateChange(oEvent) {
            if (!this._oSelectedProjectData) {
                return;
            }

            const oPicker = oEvent.getSource();
            const dDate = oPicker.getDateValue();

            if (!dDate) {
                oPicker.setValueState("None");
                return;
            }

            const dProjStart = this._oSelectedProjectData.startDate;
            const dProjEnd   = this._oSelectedProjectData.endDate;

            if (!dProjStart || !dProjEnd) {
                return;
            }

            const fnDateOnly = d => {
                const dt = new Date(d);
                return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
            };

            const dDateOnly      = fnDateOnly(dDate);
            const dProjStartOnly = fnDateOnly(dProjStart);
            const dProjEndOnly   = fnDateOnly(dProjEnd);

            const bIsStart    = oPicker === this.byId("idWPStartDatePicker");
            const bOutOfRange = bIsStart ? dDateOnly < dProjStartOnly : dDateOnly > dProjEndOnly;

            if (bOutOfRange) {
                const oDateFmt = DateFormat.getDateInstance({ pattern: "MMM d, yyyy" });
                oPicker.setValueState("Error");
                oPicker.setValueStateText(this.getResourceBundle().getText("WP_DATE_RANGE_ERR", [
                    oDateFmt.format(dProjStartOnly),
                    oDateFmt.format(dProjEndOnly)
                ]));
            } else {
                oPicker.setValueState("None");
            }
        },

        /**
         * Appends an empty resource row to workpackageModel>/workPackageResources.
         * @public
         */
        onAddResource() {
            const oModel = this.getView().getModel("workpackageModel");
            const aRows = oModel.getProperty("/workPackageResources") || [];
            aRows.push({
                role: "",
                deliveryOrg: this._oSelectedProjectData ? this._oSelectedProjectData.organizationID : "",
                resourceID: "",
                resourceName: "",
                effort: 1,
                isConfirmed: false
            });
            oModel.setProperty("/workPackageResources", aRows);
        },

        /**
         * Removes the bound row from workpackageModel>/workPackageResources after confirmation.
         * @param {sap.ui.base.Event} oEvent - Delete button press event
         * @public
         */
        onDeleteResource(oEvent) {
            const oContext = oEvent.getSource().getBindingContext("workpackageModel");
            MessageBox.confirm(this.getResourceBundle().getText("DELETE_RESOURCE_CONFIRM_MSG"), {
                onClose: (sAction) => {
                    if (sAction === MessageBox.Action.OK) {
                        const oModel = oContext.getModel();
                        const sPath = oContext.getPath();
                        const iIdx = parseInt(sPath.substring(sPath.lastIndexOf("/") + 1), 10);
                        const aRows = oModel.getProperty("/workPackageResources");
                        aRows.splice(iIdx, 1);
                        oModel.setProperty("/workPackageResources", aRows);
                    }
                }
            });
        },

        /**
         * Clears the bound row's resourceName when the resource ID input is emptied.
         * @param {sap.ui.base.Event} oEvent - Input change event
         * @public
         */
        onResourceChange(oEvent) {
            const sResourceID = oEvent.getSource().getValue();
            if (!sResourceID || sResourceID.trim() === "") {
                const oContext = oEvent.getSource().getBindingContext("workpackageModel");
                if (oContext) {
                    oContext.getModel().setProperty(oContext.getPath() + "/resourceName", "");
                }
            }
        },

        /**
         * Copies PersonelNumber + Description from the picked suggestion into the bound row.
         * @param {sap.ui.base.Event} oEvent - suggestionItemSelected event
         * @public
         */
        onChangeResourceSelected(oEvent) {
            const oSelectedItem = oEvent.getParameter("selectedItem");
            if (!oSelectedItem) {
                return;
            }
            const oSuggestionContext = oSelectedItem.getBindingContext();
            const oRowContext = oEvent.getSource().getBindingContext("workpackageModel");
            if (!oRowContext) {
                return;
            }
            const oModel = oRowContext.getModel();
            const sPath = oRowContext.getPath();
            oModel.setProperty(sPath + "/resourceID", oSuggestionContext.getProperty("PersonelNumber"));
            oModel.setProperty(sPath + "/resourceName", oSuggestionContext.getProperty("Description"));
        },

        /**
         * Filters suggestion items by ID or Description (OR).
         * @param {sap.ui.base.Event} oEvent - suggest event
         * @public
         */
        onSuggestIDDesc(oEvent) {
            const sValue = oEvent.getParameter("suggestValue");
            const oFilter = new Filter({
                filters: [
                    new Filter("ID", FilterOperator.Contains, sValue),
                    new Filter("Description", FilterOperator.Contains, sValue)
                ],
                and: false
            });
            oEvent.getSource().getBinding("suggestionItems").filter(oFilter);
        },

        // Added WP:Mahak 2026-04-28 : Submit with mandatory field validation and error popup
        /**
         * Validates all mandatory fields and shows an error popup listing missing ones.
         * Proceeds with submit only when all mandatory fields are filled.
         * @public
         */
        onSubmit() {
            const aMissing = this._validateMandatoryFields();

            if (aMissing.length > 0) {
                const sHeader = this.getResourceBundle().getText("MANDATORY_WP_SUBMIT_ERR");
                const sFields = aMissing.map(sLabel => "• " + sLabel).join("\n");
                MessageBox.error(sHeader + "\n\n" + sFields);
                return;
            }

            if (!this._validateDateRange()) {
                return;
            }

            // TODO: implement submit logic
        },

        /* =========================================================== */
        /* ==================== PRIVATE METHODS ====================== */
        /* =========================================================== */

        // Added WP:Mahak 2026-04-28 : Validates mandatory fields, sets Error/None valueState on each control
        /**
         * Checks every mandatory field. Sets Error valueState on empty controls.
         * @returns {string[]} Array of missing field label strings
         * @private
         */
        _validateMandatoryFields() {
            const oModel = this.getView().getModel("workpackageModel");
            const oData  = oModel.getData();
            const oBundle = this.getResourceBundle();
            const sMandatoryErr = oBundle.getText("MANDATORY_FIELD_ERR");
            const aMissing = [];

            aMandatoryFields.forEach(oField => {
                const oControl = this.byId(oField.id);
                const vValue   = oData[oField.key];
                const bEmpty   = !vValue || (typeof vValue === "string" && vValue.trim() === "");

                if (oControl) {
                    oControl.setValueState(bEmpty ? "Error" : "None");
                    if (bEmpty) {
                        oControl.setValueStateText(sMandatoryErr);
                    }
                }

                if (bEmpty) {
                    aMissing.push(oBundle.getText(oField.labelKey));
                }
            });

            return aMissing;
        },

        /**
         * Clears all validation error states on mandatory field controls
         * @private
         */
        _clearValidationStates() {
            aMandatoryFields.forEach(oField => {
                const oControl = this.byId(oField.id);
                if (oControl) {
                    oControl.setValueState("None");
                }
            });
        },

        // Added WP:Mahak 2026-04-29
        /**
         * Validates that the WP start and end dates fall within the project's date range.
         * Sets Error valueState on out-of-range date pickers and shows a MessageBox.
         * Returns true when the dates are valid or no project date data is available.
         * @returns {boolean} true = valid, false = out-of-range
         * @private
         */
        _validateDateRange() {
            if (!this._oSelectedProjectData) {
                return true;
            }

            const oModel = this.getView().getModel("workpackageModel");
            const dWPStart = oModel.getProperty("/startDate");
            const dWPEnd = oModel.getProperty("/endDate");

            const dProjStart = this._oSelectedProjectData.startDate;
            const dProjEnd = this._oSelectedProjectData.endDate;

            if (!dWPStart || !dWPEnd || !dProjStart || !dProjEnd) {
                return true;
            }

            // Strip time component for a date-only comparison
            const fnDateOnly = d => {
                const dt = new Date(d);
                return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
            };

            const dWPStartOnly  = fnDateOnly(dWPStart);
            const dWPEndOnly    = fnDateOnly(dWPEnd);
            const dProjStartOnly = fnDateOnly(dProjStart);
            const dProjEndOnly   = fnDateOnly(dProjEnd);

            const oStartPicker = this.byId("idWPStartDatePicker");
            const oEndPicker   = this.byId("idWPEndDatePicker");
            const oDateFmt = DateFormat.getDateInstance({ pattern: "MMM d, yyyy" });
            const sProjStart = oDateFmt.format(dProjStartOnly);
            const sProjEnd   = oDateFmt.format(dProjEndOnly);

            let bValid = true;

            if (dWPStartOnly < dProjStartOnly) {
                oStartPicker.setValueState("Error");
                oStartPicker.setValueStateText(this.getResourceBundle().getText("WP_DATE_RANGE_ERR", [sProjStart, sProjEnd]));
                bValid = false;
            } else {
                oStartPicker.setValueState("None");
            }

            if (dWPEndOnly > dProjEndOnly) {
                oEndPicker.setValueState("Error");
                oEndPicker.setValueStateText(this.getResourceBundle().getText("WP_DATE_RANGE_ERR", [sProjStart, sProjEnd]));
                bValid = false;
            } else {
                oEndPicker.setValueState("None");
            }

            if (!bValid) {
                MessageBox.error(this.getResourceBundle().getText("WP_DATE_RANGE_ERR", [sProjStart, sProjEnd]));
            }

            return bValid;
        },

        /**
         * Deletes the draft work package entry from the staging table via OData context
         * @private
         */
        _deleteDraft() {
            const oModel = this.getView().getModel("workpackageModel");
            const oContext = this.getView().getBindingContext();
            const oResourceBundle = this.getResourceBundle();

            oModel.setProperty("/pageBusy", true);
            oContext.delete().then(() => {
                oModel.setProperty("/pageBusy", false);
                MessageBox.success(oResourceBundle.getText("DELETE_DRAFT_SUCCESS_MSG"), {
                    onClose: () => {
                        this._clearValidationStates();
                        this.getRouter().navTo(this.constants.ROUTES.DASHBOARD);
                    }
                });
            }, oError => {
                oModel.setProperty("/pageBusy", false);
                this._handleError(oError, oResourceBundle.getText("DELETE_DRAFT_ERR_MSG"));
            });
        },

        /**
         * Resets form data when the route is matched and reads the project data
         * that was stored by Dashboard.onCreateWP before navigation.
         * @private
         */
        _onRouteMatched() {
            this._clearValidationStates();
            this._oSelectedProjectData = this.getOwnerComponent().getModel("dashboardModel").getProperty("/selectedProjectData");

            const oModel = this.getView().getModel("workpackageModel");
            oModel.setProperty("/pageBusy", false);
            oModel.setProperty("/workPackageName", "");
            oModel.setProperty("/workPackageDescription", "");
            oModel.setProperty("/startDate", null);
            oModel.setProperty("/endDate", null);
            oModel.setProperty("/workPackageType", "");
            oModel.setProperty("/contractType", "");
            oModel.setProperty("/productID", "");
            oModel.setProperty("/productDescription", "");
            oModel.setProperty("/profitCenter", "");
            oModel.setProperty("/amountToBeBilled", "");
            oModel.setProperty("/wbsElement", "");
            oModel.setProperty("/discountPercentage", "");
            oModel.setProperty("/acv", "");
            oModel.setProperty("/overrideBillingCombination", "");
            oModel.setProperty("/timeRecordingBlocked", false);
            oModel.setProperty("/activityAllocationBlocked", false);
            oModel.setProperty("/concurExpensePostingBlocked", false);
            oModel.setProperty("/purchasingBlocked", false);
            oModel.setProperty("/otherExpensePostingBlocked", false);
            oModel.setProperty("/bridgeCategory", "");
            oModel.setProperty("/affiliateIndicator", false);
            oModel.setProperty("/affiliatePRNo", "");
            oModel.setProperty("/billingFrequency", "");
            oModel.setProperty("/firstBillingDate", "");
            oModel.setProperty("/subsequentBillingDate", "");
            oModel.setProperty("/billingPlan", [
                { billingDueDate: "", processingStatus: "Open" },
                { billingDueDate: "", processingStatus: "Open" }
            ]);
            oModel.setProperty("/workPackageResources", []);
        }
    });
});
