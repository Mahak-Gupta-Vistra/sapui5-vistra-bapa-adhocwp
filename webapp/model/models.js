sap.ui.define([
    "sap/ui/model/json/JSONModel",
    "sap/ui/Device",
    "com/vistra/bapa/adhocwp/utils/Constants",
    "sap/f/library"
],
    function (JSONModel, Device, Constants, sapFLib) {
        "use strict";

        return {
            /**
             * Provides runtime information for the device the UI5 app is running on as a JSONModel.
             * @returns {sap.ui.model.json.JSONModel} The device model.
             */
            createDeviceModel() {
                const oModel = new JSONModel(Device);
                oModel.setDefaultBindingMode("OneWay");
                return oModel;
            },

            /*
             * Method to create constants model
             * @public
             * @return sap.ui.model.JSON oModel - View Model
             */
            createConstantsModel() {
                const oModel = new JSONModel(Constants);
                oModel.setDefaultBindingMode("OneWay");
                return oModel;
            },

            /*
             * Method to create dashboard view model
             * @public
             * @return sap.ui.model.JSON oModel - View Model
             */
            createDashboardModel() {
                return new JSONModel({
                    pageBusy: false,
                    selectedTab: Constants.ICON_TAB_KEYS.STAGED_PROJECTS,
                    filters: {
                        soldTo: [],
                        projectID: [],
                        opportunityID: "",
                        serviceOrgs: [],
                        CDMs: [],
                        projectName: "",
                        billTo: [],
                        currencies: [],
                        fromDate: null,
                        toDate: null,
                        transactionTypes: [],
                        lastWorked: "",
                        statuses: [],
                        submittedBy: "",
                        projectManager: "",
                        projectPartner: ""
                    },
                    editProject: {
                        projectID: "",
                        projectName: "",
                        opportunityID: "",
                        transactionType: "",
                        closureReason: "",
                        effectiveDate: null,
                        workPackages: []
                    },
                    mode: "",
                    excelUpload: [],
                    selectedProjectData: null
                });
            },

            /*
             * Method to create dashboard view model
             * @public
             * @return sap.ui.model.JSON oModel - View Model
             */
            createDetailModel() {
                return new JSONModel({
                    pageBusy: false,
                    layout: sapFLib.LayoutType.OneColumn,
                    iconTabKey: Constants.ICON_TAB_KEYS.HEADER,
                    rejectComments: "",
                    showInvoiced: true
                });
            },

            /*
             * Method to create wizard view model
             * @public
             * @return sap.ui.model.JSON oModel - View Model
             */
            createWizardModel() {
                return new JSONModel({
                    pageBusy: true,
                    opportunityID: "",
                    projectID: "",
                    workPackageTableTitle: "",
                    layout: sapFLib.LayoutType.OneColumn,
                    addResource: {
                        roleID: "",
                        roleName: "",
                        deliveryOrgID: "",
                        resourceID: "",
                        resourceName: "",
                        plannedEffort: 1,
                        confirmed: false
                    },
                    vhDialogSearch: "",
                    vhConfig: {},
                    showInvoiced: true
                });
            },

             /*
            * Method to create model for storing desc values
            * @public
            * @return sap.ui.model.JSON oModel - View Model
            */
            createVHModel() {
                return new JSONModel();
            }
        };
    });