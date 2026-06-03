sap.ui.define([
    "com/vistra/bapa/adhocwp/controller/BaseController",
    "com/vistra/bapa/adhocwp/model/models",
    "sap/f/library",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/ui/core/Messaging",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/format/NumberFormat",
    "sap/ui/core/format/DateFormat"
], (BaseController, models, sapFLib, MessageBox, MessageToast, Messaging, Filter, FilterOperator, NumberFormat, DateFormat) => {
    "use strict";

    return BaseController.extend("com.vistra.bapa.adhocwp.controller.Wizard", {

        /* =========================================================== */
        /* ==================== LIFECYCLE METHODS ==================== */
        /* =========================================================== */

        /**
         * Called when a controller is instantiated and its View controls (if available) are already created.
         * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
         */
        onInit() {
            const oComponent = this.getOwnerComponent();
            oComponent.setModel(models.createWizardModel(), "wizardModel");
            this._oViewModel = oComponent.getModel("wizardModel");

            // set message model
            this.getView().setModel(Messaging.getMessageModel(), "message");

            // activate automatic message generation for complete view
            Messaging.registerObject(this.getView(), true);

            oComponent.getRouter().getRoute(this.constants.ROUTES.WIZARD).attachPatternMatched(this._onRouteMatched, this);
        },

        /* =========================================================== */
        /* ==================== PUBLIC METHODS ======================= */
        /* =========================================================== */

        /**
         * Fired on message popover press
         * @param {object} oEvent - sap.ui.base.Event
         * @public
         */
        onMessagePopoverPress(oEvent) {
            const oSourceControl = oEvent.getSource();
            if (!this._oMessagePopover) {
                this.loadFragment({ name: "com.vistra.bapa.adhocwp.view.fragments.wizard.MessagePopover" }).then(oPopover => {
                    this._oMessagePopover = oPopover;
                    this._oMessagePopover.openBy(oSourceControl);
                });
            } else {
                this._oMessagePopover.openBy(oSourceControl);
            }
        },

        /**
         * Fires on next step button press
         * @public
         */
        onNextStep() {
            const oWizard = this._getWizardControl();
            this._iSelectedStepIndex = oWizard.getSteps().indexOf(this._oSelectedStep);

            const oTable = this.byId("idRolesWizardTable");
            const aItems = oTable.getItems();

            let bError = false;

            aItems.forEach((oItem) => {
                const oContext = oItem.getBindingContext();
                const oData = oContext.getObject();

                const oInput = oItem.getCells()[1]; // only for value state

                if (oData.projectPartnerID && !oData.projectPartnerName) {
                    oInput.setValueState("Error");
                    oInput.setValueStateText(
                        this.getResourceBundle().getText("Please_select_Business_Partner")
                    );
                    bError = true;
                } else {
                    oInput.setValueState("None");
                }
            });

            if (bError) {
                sap.m.MessageBox.error(
                    this.getResourceBundle().getText("Please_select_Business_Partner")
                );
                return;
            }

            // only validate customers when transaction type = new
            if (this._iSelectedStepIndex === 0 && this.getView().getBindingContext().getObject().transactionType === this.constants.TRANSACTION_TYPES.NEW.KEY) {
                this._validateCustomers();
                return;
            }

            this._goToNextStep();
        },

        /**
         * Fires on previous step button press
         * @public
         */
        onPreviousStep() {
            const oWizard = this._getWizardControl();
            this._iSelectedStepIndex = oWizard.getSteps().indexOf(this._oSelectedStep);
            const oPreviousStep = oWizard.getSteps()[this._iSelectedStepIndex - 1];

            oWizard.previousStep();

            this._iSelectedStepIndex--;
            this._oSelectedStep = oPreviousStep;

            this._handleButtonsVisibility();
        },

        /**
         * Fires on wizard navigation change
         * @param {object} oEvent - sap.ui.base.Event
         * @public
         */
        handleNavigationChange(oEvent) {
            const oWizard = this._getWizardControl();

            this._oSelectedStep = oEvent.getParameter("step");
            this._iSelectedStepIndex = oWizard.getSteps().indexOf(this._oSelectedStep);
            this._handleButtonsVisibility();
        },

        /**
         * Fires on wizard cancel button press
         * @public
         */
        onWizardCancel() {
            this.getRouter().navTo(this.constants.ROUTES.DASHBOARD);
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
         * Fires on close middle column
         * @public
         */
        onCloseMidColumn() {
            this._oViewModel.setProperty("/layout", sapFLib.LayoutType.OneColumn);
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
                    name: "com.vistra.bapa.adhocwp.view.fragments.wizard.WorkPackageDetail"
                });
            }
            this._oMiddleColumn.then(oFragment => {
                const oContext = oEvent.getParameter("listItem").getBindingContext();
                setTimeout(() => {
                    this._getWorkPackageDetailPage().bindElement({
                        path: oContext.getPath(),
                        parameters: {
                            $expand: "project,pricingConditions",
                            $$updateGroupId: "$direct",
                            $$groupId: "$direct"
                        },
                        events: {
                            dataReceived: () => {
                                this._setPricingFilters();

                                // reset to true by default
                                this._oViewModel.setProperty("/showInvoiced", true);
                                this.filterBillingItems();
                                Messaging.removeAllMessages();
                                this._oViewModel.setProperty("/pageBusy", false);
                            }
                        }
                    });
                }, 10); // set minor delay to separate from initial failed batch call from before binding

                this.byId("idWizardFlexibleColumnLayout").addMidColumnPage(oFragment);
                this._oViewModel.setProperty("/layout", sapFLib.LayoutType.TwoColumnsMidExpanded);
            });
        },

        /**
         * Fires on pricing fields change
         * @param {object} oEvent - sap.ui.base.Event
         * @param {string} sProperty - Property to update
         * @public
         */
        onPricingChange(oEvent, sProperty) {
            const oInput = oEvent.getSource();
            const oContext = oInput.getBindingContext();
            const sValue = oEvent.getParameter("value");

            oContext.setProperty(sProperty, sValue);
        },

        /**
         * Fires on date fields change
         * @param {object} oEvent - sap.ui.base.Event
         * @param {string} sProperty - Property to update
         * @public
         */
        onDateManualChange(oEvent, sProperty) {
            const oInput = oEvent.getSource();
            const oContext = oInput.getBindingContext();
            const sValue = oEvent.getParameter("value");

            const oDateFormat = DateFormat.getDateInstance({
                pattern: "yyyy-MM-dd"
            });
            oContext.setProperty(sProperty, oDateFormat.format(new Date(sValue)) || null);
        },

        /**
         * Fires on add resource button press
         * @public
         */
        onAddResource() {
            const oWorkPackage = this._getWorkPackageDetailPage().getBindingContext().getObject();
            const oProject = this.getView().getBindingContext().getObject();

            // default fields
            this._oViewModel.setProperty("/addResource", {
                roleID: "",
                deliveryOrg: "",
                resourceID: "",
                plannedEffort: 1,
                confirmed: false,
                projectTransactionType: oProject.transactionType,
                wpTransactionType: oWorkPackage.transactionType,
                projectStage: oProject.projectStage
            });

            // default deliv org
            this._oViewModel.setProperty("/addResource/deliveryOrg", oProject.organizationID);

            this._oViewModel.refresh(true);

            if (!this._oResourceDialog) {
                this._oResourceDialog = this.loadFragment({
                    name: "com.vistra.bapa.adhocwp.view.fragments.wizard.AddResourceDialog"
                });
            }

            this._oResourceDialog.then(oDialog => {
                this.getView().addDependent(oDialog);
                oDialog.open();
            });
        },

        /**
         * Fires on add resource dialog cancel
         * @public
         */
        onAddResourceCancel() {
            this._oResourceDialog.then(oDialog => {
                oDialog.close();
            });
        },

        /**
         * Fires on create resource
         * @public
         */
        createResource() {
            this._oViewModel.setProperty("/pageBusy", true);

            const oResource = this._oViewModel.getProperty("/addResource");
            const oBinding = this.byId("idWorkPackageResourcesTable").getBinding("items");
            const oContext = oBinding.create({
                role: oResource.roleID,
                deliveryOrg: oResource.deliveryOrg,
                resourceID: oResource.resourceID,
                resourceName: oResource.resourceName,
                effort: parseInt(oResource.plannedEffort, 10),
                isConfirmed: oResource.confirmed
            });

            oContext.created().then(() => {
                this._oViewModel.setProperty("/pageBusy", false);
                this.onAddResourceCancel();
                MessageToast.show(this.getResourceBundle().getText("ADD_RESOURCE_SUCCESS_MSG"));
            });
        },

        /**
         * Fires on create resource
         * @param {object} oEvent - sap.ui.base.Event
         * @public
         */
        onDeleteResource(oEvent) {
            const oContext = oEvent.getSource().getBindingContext();

            MessageBox.confirm(this.getResourceBundle().getText("DELETE_RESOURCE_CONFIRM_MSG"), {
                onClose: (sAction) => {
                    if (sAction === MessageBox.Action.OK) {
                        this._deleteResource(oContext);
                    }
                }
            });
        },

        /**
         * Fires on submit press
         * @public
         */
        onSubmit() {
            try {
                this._oViewModel.setProperty("/pageBusy", true);
                const oProject = this.getView().getBindingContext().getObject();
                const oPayload = {
                    opportunityID: oProject.opportunityID,
                    projectID: oProject.projectID
                };

                const oPromise = this.executeAction(oPayload, this.constants.APIS.SUBMIT_ACTION);
                oPromise.then(() => {
                    MessageBox.success(this.getResourceBundle().getText("SUBMIT_SUCCESS_MSG"), {
                        onClose: () => {
                            this.onWizardCancel();
                        }
                    });
                    this._oViewModel.setProperty("/pageBusy", false);
                });

                oPromise.catch(oError => {
                    this._handleSubmitError(oError);
                });
            } catch (oError) {
                this._handleError(oError);
            }
        },

        /**
         * Fires on request email
         * @public
         */
        onRequestEmail() {
            try {
                this._oViewModel.setProperty("/pageBusy", true);

                const oProject = this.getView().getBindingContext().getObject();
                const oPayload = {
                    opportunityID: oProject.opportunityID,
                    projectID: oProject.projectID,
                    recipient: oProject.projectPartnerID
                };

                const oPromise = this.executeAction(oPayload, this.constants.APIS.REQUEST_EMAIL);
                oPromise.then(() => {
                    this.getView().getBindingContext().refresh();
                    MessageToast.show(this.getResourceBundle().getText("EMAIL_SUCCESS_MSG"));
                    this._oViewModel.setProperty("/pageBusy", false);
                });

                oPromise.catch(oError => {
                    this._handleError(oError, this.getResourceBundle().getText("SEND_EMAIL_ERR_MSG"));
                });
            } catch (oError) {
                this._handleError(oError);
            }
        },

        /**
         * Fires on add resource selected
         * @param {object} oEvent - sap.ui.base.Event
         * @public
         */
        onAddResourceSelected(oEvent) {
            const oSelectedItem = oEvent.getParameter("selectedItem");
            if (oSelectedItem) {
                const oContext = oSelectedItem.getBindingContext();
                const sPersonnelNumber = oContext.getProperty("PersonelNumber"); // or ID

                // Set to your wizard model
                const oWizardModel = this.getModel("wizardModel");
                oWizardModel.setProperty("/addResource/resourceID", sPersonnelNumber);
                oWizardModel.setProperty("/addResource/resourceName", oContext.getProperty("Description"));
            }
        },

        /**
         * Fires on add resource selected
         * @param {object} oEvent - sap.ui.base.Event
         * @public
         */
        onChangeResourceSelected(oEvent) {
            const oSelectedItem = oEvent.getParameter("selectedItem");
            if (oSelectedItem) {
                const oContext = oSelectedItem.getBindingContext();

                oEvent.getSource().getBindingContext().setProperty("resourceID", oContext.getProperty("PersonelNumber"));
                oEvent.getSource().getBindingContext().setProperty("resourceName", oContext.getProperty("Description"));
            }
        },

        /**
         * Event handler for changes to the Project Manager input field.
         * @param {object} oEvent - sap.ui.base.Event
         * @param {boolean} bCreateNewResource - Create new
         * @returns {void}
         */
        onResourceChange(oEvent, bCreateNewResource) {
            const sResourceID = oEvent.getSource().getValue();

            if (!sResourceID || sResourceID.trim() === "") {
                if (bCreateNewResource) {
                    this._oViewModel.setProperty("/addResource/resourceName", "");
                } else {
                    const oBindingContext = oEvent.getSource().getBindingContext();
                    oBindingContext.setProperty("resourceName", "");
                }
            }
        },

        /**
         * Fires on suggest with ID and desc
         * @param {object} oEvent - sap.ui.base.Event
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

            const oBinding = oEvent.getSource().getBinding("suggestionItems");
            oBinding.filter(oFilter);
        },

        /**
         * Fires on WP step activate
         * Reset to one column
         * @public
         */
        onWPStepActivate() {
            this._oViewModel.setProperty("/layout", sapFLib.LayoutType.OneColumn);
        },

        /**
         * Event handler for changes to the Project Manager input field.
         * Copy project manager into project partner if project partner is blank
         * @param {object} oEvent - sap.ui.base.Event
         * @returns {void}
         */

        onProjectManagerChanged(oEvent) {
            const sManager = oEvent.getSource().getValue();

            if (!sManager) {
                this.getView().getBindingContext().setProperty("projectManagerName", "");
                return;
            }
        },

        //Event Will Call on live Change
        onProjectPartnerLiveChange(oEvent) {
            const oContext = oEvent.getSource().getBindingContext();

            oContext.setProperty("projectPartnerID", "");
            oContext.setProperty("projectPartnerName", "");
            oContext.setProperty("projectPartnerBusinessPartnerID", "");
        },
        /**
         * Fires on project manager suggestion select
         * @param {object} oEvent - sap.ui.base.Event
         * @returns {void}
         */
        onProjectManagerSelect(oEvent) {
            const oSelectedItem = oEvent.getParameter("selectedItem");
            if (oSelectedItem) {
                const oContext = oSelectedItem.getBindingContext();
                const oBindingContext = oEvent.getSource().getBindingContext();

                oBindingContext.setProperty("projectManagerName", oContext.getProperty("Description"));

                const sProjectPartnerID = oBindingContext.getObject().projectPartnerID;

                if (!sProjectPartnerID || sProjectPartnerID.trim() === "") {
                    oBindingContext.setProperty("projectPartnerID", oContext.getProperty("ID"));
                    oBindingContext.setProperty("projectPartnerName", oContext.getProperty("Description"));
                }
            }
        },

        /**
         * Fires on partner suggestion select
         * @param {object} oEvent - sap.ui.base.Event
         * @param {string} sDescProperty - Description property to update
         * @returns {void}
         */
        onPartnerSelect(oEvent, sDescProperty) {
            const oSelectedItem = oEvent.getParameter("selectedItem")?.getBindingContext()?.getObject();

            if (oSelectedItem) {
                this.getView().getBindingContext().setProperty(sDescProperty, oSelectedItem.Description);

                if (sDescProperty === "projectPartnerName") { // save BP ID for project partner
                    this.getView().getBindingContext().setProperty("projectPartnerBusinessPartnerID", oSelectedItem.BusinessPartnerID);
                }
            }
        },

        /**
         * Fires on project partner change
         * @param {object} oEvent - sap.ui.base.Event
         * @returns {void}
         */
        onProjectPartnerChange(oEvent) {
            const sManager = oEvent.getSource().getValue();

            if (!sManager) {
                this.getView().getBindingContext().setProperty("projectPartnerName", "");
                this.getView().getBindingContext().setProperty("projectPartnerBusinessPartnerID", "");
            }
        },

        /**
         * Fires on partner change
         * @param {object} oEvent - sap.ui.base.Event
         * @param {string} sDescProperty - Description property to update
         * @returns {void}
         */
        onPartnerChange(oEvent, sDescProperty) {
            // set desc to blank if cleared
            if (!oEvent.getParameter("value")) {
                this.getView().getBindingContext().setProperty(sDescProperty, "");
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
         * Fires on TE discount search
         * @param {object} oEvent - sap.ui.base.Event
         * @public
         */
        async onDiscountChange(oEvent) {
            const oWP = oEvent.getSource().getBindingContext().getObject();
            if (oWP.contractType !== this.constants.CONTRACT_TYPES.TIME_EXPENSE.KEY) {
                return;
            }

            const oTable = this.byId("idTEWizardTable");
            const fDiscount = parseFloat(oWP.discountPercentage) || 0;
            const sCurrency = oWP.project.currency;
            const oCurrencyFormat = NumberFormat.getCurrencyInstance({ "showMeasure": false, "groupingEnabled": false });

            this._oViewModel.setProperty("/pageBusy", true);

            for (const oItem of oTable.getItems()) {
                const oContext = oItem.getBindingContext();
                const fOriginalAmount = oContext.getObject().originalAmount;

                // Calculate the discounted amount: original - (discount% of original)
                let fDiscountedAmt = fOriginalAmount - (fDiscount * fOriginalAmount / 100);
                fDiscountedAmt = sCurrency ? oCurrencyFormat.format(fDiscountedAmt, sCurrency) : fDiscountedAmt.toFixed(2);

                if (oContext.getObject().amount !== fDiscountedAmt) {
                    await oContext.setProperty("amount", fDiscountedAmt);
                }
            }

            this._getWorkPackageDetailPage().bindElement({
                path: oEvent.getSource().getParent().getBindingContext().getPath(),
                parameters: {
                    $expand: "project,pricingConditions",
                    $$updateGroupId: "$direct",
                    $$groupId: "$direct"
                },
                events: {
                    dataReceived: () => {
                        this._setPricingFilters();
                        Messaging.removeAllMessages();
                        this._oViewModel.setProperty("/pageBusy", false);
                    }
                }
            });
        },

        /**
         * Fires on delete draft
         * @private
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

        /**
         * Fires on service dates change
         * @param {object} oEvent - sap.ui.base.Event
         * @private
         */
        onServiceDateChange(oEvent) {
            const oBillingItem = oEvent.getSource().getBindingContext().getObject();
            const aItems = this.byId("idServiceDatesWizardTable").getItems();

            // convert YYYY-mm-DD date to date object
            const fnToDate = (sDate) => {
                const [y, m, d] = sDate.split("-");
                return new Date(y, m - 1, d);
            };

            const fnCheckOverlap = (aData, oChangedItem) => {
                if (!oChangedItem.serviceStartDate || !oChangedItem.serviceEndDate) {
                    return false;
                }

                const oChanged = {
                    ID: oChangedItem.ID,
                    startDate: fnToDate(oChangedItem.serviceStartDate),
                    endDate: fnToDate(oChangedItem.serviceEndDate)
                };

                return aData.some(function (oData) {
                    const oItem = oData.getBindingContext().getObject();
                    if (oItem.ID === oChanged.ID) {
                        return false; // exclude itself
                    }

                    // skip items with missing dates
                    if (!oItem.serviceStartDate || !oItem.serviceEndDate) {
                        return false;
                    }

                    const dStart = fnToDate(oItem.serviceStartDate);
                    const dEnd = fnToDate(oItem.serviceEndDate);

                    // overlap condition
                    return oChanged.startDate <= dEnd && dStart <= oChanged.endDate;
                });
            };

            if (fnCheckOverlap(aItems, oBillingItem)) {
                MessageBox.warning(this.getResourceBundle().getText("SERVICE_DATE_WARNING_MSG"));
            }
        },

        /**
         * Filter billing items
         * @public
         */
        filterBillingItems() {
            const oTable = this.byId("idServiceDatesWizardTable");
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
            // clear previous messages
            Messaging.removeAllMessages();

            // clear previous work package selection
            this._getWorkPackageList().removeSelections();

            const oParams = oEvent.getParameter("arguments");
            this._oViewModel.setProperty("/opportunityID", oParams.opportunityID);
            this._oViewModel.setProperty("/projectID", oParams.projectID);

            this.getView().bindElement({
                path: `/${this.constants.APIS.PROJECT}(opportunityID='${oParams.opportunityID}',projectID='${oParams.projectID}')`,
                parameters: {
                    $select: "status"
                },
                events: {
                    dataReceived: () => {
                        const oProject = this.getView().getBindingContext().getObject();
                        // status check in case of URL manipulation
                        if (![this.constants.STATUSES.NEW.KEY, this.constants.STATUSES.DRAFT.KEY, this.constants.STATUSES.REJECTED.KEY].includes(oProject.status) || !oProject.status) {
                            this.onWizardCancel();
                            return;
                        }

                        const iStep = this._checkTransactionType(oProject.transactionType);

                        this._iSelectedStepIndex = iStep;

                        // Clear any previous progress; only new transaction type starts at step 1
                        const oWizard = this._getWizardControl();
                        oWizard.discardProgress(oWizard.getSteps()[iStep]);
                        this._oSelectedStep = oWizard.getSteps()[this._iSelectedStepIndex];
                        oWizard.setCurrentStep(oWizard.getSteps()[iStep]);

                        this._handleButtonsVisibility();

                        this._oViewModel.setProperty("/pageBusy", false);
                    }
                }
            });
        },

        /**
         * Determines the type of transaction based on the provided transaction type.
         * 
         * @param {string} sTransactionType - The type of transaction to check.
         * @returns {number} - 1 `CHANGE` , 2  `UPSELL` or `DOWNSELL` and 0 `NEW`
         */
        _checkTransactionType(sTransactionType) {
            switch (sTransactionType) {
                case this.constants.TRANSACTION_TYPES.CHANGE.KEY:
                    return 0;
                case this.constants.TRANSACTION_TYPES.UPSELL.KEY:
                    return 1;
                default:
                    return 0;
            }
        },

        /**
         * Go to next step
         * @private
         */
        _goToNextStep() {
            const oWizard = this._getWizardControl();
            const oNextStep = oWizard.getSteps()[this._iSelectedStepIndex + 1];

            if (this._oSelectedStep && !this._oSelectedStep.bLast) {
                oWizard.goToStep(oNextStep, true);
            } else {
                oWizard.nextStep();
            }

            this._iSelectedStepIndex++;
            this._oSelectedStep = oNextStep;

            this._handleButtonsVisibility();
        },

        /**
         * Set footer buttons for wizard
         * @private
         */
        _handleButtonsVisibility() {
            const oModel = this._oViewModel;

            switch (this._iSelectedStepIndex) {
                case 0: // Project header
                    oModel.setProperty("/previousBtnVisible", false);
                    oModel.setProperty("/nextBtnVisible", true);
                    oModel.setProperty("/nextBtnEnabled", true);
                    oModel.setProperty("/submitBtnVisible", false);
                    break;
                case 1: // Work package
                    oModel.setProperty("/previousBtnVisible", true);
                    oModel.setProperty("/nextBtnVisible", false);
                    oModel.setProperty("/submitBtnVisible", true);

                    // filter work package list
                    this._filterWPList();
                    break;
                default: break;
            }
        },

        /**
         * Delete resource
         * @param {object} oContext - Context to be deleted
         * @private
         */
        _deleteResource(oContext) {
            const oResourceBundle = this.getResourceBundle();

            oContext.delete().then(() => {
                MessageToast.show(oResourceBundle.getText("DELETE_RESOURCE_SUCCESS_MSG"));
            }, oError => {
                MessageBox.error(oResourceBundle.getText("DELETE_RESOURCE_ERR_MSG"));
            });
        },

        /**
         * Validate soldto and billto customer
         * @private
         */
        _validateCustomers() {
            try {
                this._oViewModel.setProperty("/pageBusy", true);

                const oProject = this.getView().getBindingContext().getObject();

                if (!oProject.SAPCustomerID || !oProject.billToS4) {
                    this._oViewModel.setProperty("/pageBusy", false);
                    MessageBox.error(this.getResourceBundle().getText("MANDATORY_CUSTOMER_ERR_MSG"));
                    return;
                }
                const aCustomers = [...new Set([oProject.SAPCustomerID, oProject.billToS4])];
                const aFilters = [];
                aCustomers.forEach(sID => {
                    aFilters.push(new Filter("ID", FilterOperator.EQ, sID));
                });

                const oPromise = this.getEntitySet(this.constants.APIS.CUSTOMER_VH, [], aFilters);

                oPromise.then(aResults => {
                    if (aResults.length !== aCustomers.length) {
                        const sBtn = this.getResourceBundle().getText("CPVT_CUSTOMER_BTN");
                        MessageBox.error(this.getResourceBundle().getText("INVALID_CUSTOMER_ERR_MSG"), {
                            emphasizedAction: sBtn,
                            actions: [sBtn, MessageBox.Action.CLOSE],
                            onClose: (sAction) => {
                                if (sAction === MessageBox.Action.OK) {
                                    this._openCustomerApp();
                                }
                            }
                        });
                        this._oViewModel.setProperty("/pageBusy", false);
                        return;
                    }
                    MessageToast.show(this.getResourceBundle().getText("VALID_BP_SUCCESS_MSG"));
                    this._goToNextStep();
                    this._oViewModel.setProperty("/pageBusy", false);
                });

                oPromise.catch(oError => {
                    this._handleError(oError, this.getResourceBundle().getText("VALIDATE_CUSTOMER_ERR"));
                });
            } catch (oError) {
                this._handleError(oError);
            }
        },

        /**
         * Open CPVT Customer app
         * @private
         */
        _openCustomerApp() {
            sap.ushell?.Container?.getServiceAsync("Navigation").then((oCrossAppNavigator) => {
                oCrossAppNavigator.navigate({
                    target: {
                        semanticObject: this.constants.CUSTOMER_APP.OBJECT,
                        action: this.constants.CUSTOMER_APP.ACTION
                    }
                });
            });
        },

        /**
         * Filter work package list
         * For upsell/downsell, only show upsold/downsold WPs
         * @private
         */
        _filterWPList() {
            setTimeout(() => {
                const sTransactionType = this.getView().getBindingContext().getObject().transactionType;
                const oBindingItems = this._getWorkPackageList().getBinding("items");

                if (sTransactionType === this.constants.TRANSACTION_TYPES.UPSELL.KEY) {
                    oBindingItems.filter(new Filter("transactionType", FilterOperator.EQ, sTransactionType));
                } else {
                    oBindingItems.filter();
                }
            }, 50); // WP name appears blank if no delay set
        },

        /**
         * Set pricing filters
         * @private
         */
        _setPricingFilters() {
            const oPricingTypes = this.constants.PRICING_TYPES;

            this.byId("idBaseWizardVBox").getBinding("items").filter(new Filter("pricingType", FilterOperator.EQ, oPricingTypes.BASE));
            this.byId("idStaticWizardVBox").getBinding("items").filter(new Filter("pricingType", FilterOperator.EQ, oPricingTypes.STATIC));
            this.byId("idUsageWizardTable").getBinding("items").filter(new Filter("pricingType", FilterOperator.EQ, oPricingTypes.TIER));
        },

        /**
         * Delete draft customer
         * @private
         */
        _deleteDraft() {
            this._oViewModel.setProperty("/pageBusy", true);
            const oContext = this.getView().getBindingContext();
            const oResourceBundle = this.getResourceBundle();

            oContext.delete().then(() => {
                this._oViewModel.setProperty("/pageBusy", false);
                MessageBox.success(oResourceBundle.getText("DELETE_DRAFT_SUCCESS_MSG"), {
                    onClose: () => {
                        this.onWizardCancel();
                    }
                });
            }, oError => {
                this._oViewModel.setProperty("/pageBusy", false);
                MessageBox.error(oError.toString() || oResourceBundle.getText("DELETE_DRAFT_ERR_MSG"));
            });
        },

        /**
         * Get wizard control
         * @returns {object} - sap.m.Wizard
         * @private
         */
        _getWizardControl() {
            return this.byId("idWizard");
        },

        /**
         * Get work package list control
         * @returns {object} - sap.m.List
         * @private
         */
        _getWorkPackageList() {
            return this.byId("idWorkPackagesWizardList");
        },

        /**
         * Get work package detail page control
         * @returns {object} - sap.m.Page
         * @private
         */
        _getWorkPackageDetailPage() {
            return this.byId("idWorkPackagePage");
        }
    });
});
