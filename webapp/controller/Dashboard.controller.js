/* global globalThis */
sap.ui.define([
  "com/vistra/bapa/adhocwp/controller/BaseController",
  "sap/ui/model/Filter",
  "sap/ui/model/FilterOperator",
  "sap/m/Tokenizer",
  "sap/m/MessageToast",
  "sap/m/MessageBox",
  "sap/ui/core/format/DateFormat"
], (BaseController, Filter, FilterOperator, Tokenizer, MessageToast, MessageBox, DateFormat) => {
  "use strict";


  return BaseController.extend("com.vistra.bapa.adhocwp.controller.Dashboard", {

    /* =========================================================== */
    /* ==================== LIFECYCLE METHODS ==================== */
    /* =========================================================== */

    /**
     * Called when a controller is instantiated and its View controls (if available) are already created.
     * Can be used to modify thfe View before it is displayed, to bind event handlers and do other one-time initialization.
     */
    onInit() {
      this._oViewModel = this.getOwnerComponent().getModel("dashboardModel");

      // set odata V2 model for smart filter bar / smart tables
      const oModelV2 = this.getOwnerComponent().getModel("projectV2");
      this._getFilterBarControl().setModel(oModelV2);
const oAdhocModelV2 = this.getOwnerComponent().getModel("adhocwp1");
      const oAuditSmartTable = this._getAuditLogSmartTable();
      if (oAuditSmartTable) { oAuditSmartTable.setModel(oAdhocModelV2); }

      // Stage table binds natively to the Requests entity of the adhoc service via its OData V2
      // endpoint (/odata/v2/api/v1/adhocwp/) — sap.ui.comp.SmartTable only supports OData V2.
     
      this._getSmartTableControl().setModel(oAdhocModelV2);

      const oS4SmartTable = this._getS4SmartTable();
      if (oS4SmartTable) { oS4SmartTable.setModel(oModelV2); }

      const oStartupParams = this.getOwnerComponent().getComponentData()?.startupParameters;

      if (oStartupParams?.mode?.length > 0) {
        this._oViewModel.setProperty("/mode", oStartupParams.mode[0]);
        this._setDefaultFilters(oStartupParams.mode[0]);
      }

      this._setDefaultSorter();

      const sLoggedInUser = sap?.ushell?.Container?.getService("UserInfo")?.getEmail();
      if (sLoggedInUser) {
        this._sLoggedInUser = sLoggedInUser;
        this._oViewModel.setProperty("/filters/submittedBy", sLoggedInUser);
        this._oViewModel.setProperty("/filters/projectManager", sLoggedInUser);
        this._oViewModel.setProperty("/filters/projectPartner", sLoggedInUser);
      }

      oModelV2.attachMetadataFailed(() => {
        MessageBox.error(this.getResourceBundle().getText("METADATA_ERR_MSG"));
      });

      this.getOwnerComponent().getRouter().getRoute(this.constants.ROUTES.DASHBOARD).attachPatternMatched(this._onRouteMatched, this);
    },

    /* =========================================================== */
    /* ==================== PUBLIC METHODS ======================= */
    /* =========================================================== */

    /*
     * Fires before stage table load 
     * @param {object} oEvent - sap.ui.base.Event
     * @public
     */
    onBeforeRebindStageTable(oEvent) {
      const oBindingParams = oEvent.getParameter("bindingParams");

      // 1. Get the custom data object
      if (this._getFilterBarControl().getCustomFilterData() !== undefined) {

        var oCustomData = this._getFilterBarControl().getCustomFilterData().filters;

        if (!oCustomData) {
          return;
        }

        // 2. Iterate and transform into UI5 Filters
        // Map the filter-bar keys to the adhoc Requests entity properties. Keys without a
        // Requests equivalent (soldTo, billTo, serviceOrgs, CDMs, currencies, transactionTypes)
        // are skipped so we never filter on a property the entity doesn't expose.
        const oFilterMap = {
          projectID: "ProjectID",
          opportunityID: "OpportunityID",
          statuses: "Status"
        };

        Object.keys(oCustomData).forEach(function (sKey) {
          var vValue = oCustomData[sKey];

          var sFilterProperty = oFilterMap[sKey];
          if (!sFilterProperty) {
            return;
          }

          // Handle Arrays (e.g., statuses)
          if (Array.isArray(vValue) && vValue.length > 0) {
            var aMultiFilters = vValue.map(function (sVal) {
              return new sap.ui.model.Filter(sFilterProperty, sap.ui.model.FilterOperator.EQ, sVal);
            });

            // Push as a combined OR filter for this specific key
            oBindingParams.filters.push(new sap.ui.model.Filter({
              filters: aMultiFilters,
              and: false
            }));
          }

          // Handle Strings (e.g., projectID, opportunityID)
          else if (vValue && typeof vValue === "string" && vValue.trim() !== "") {
            oBindingParams.filters.push(
              new sap.ui.model.Filter(sFilterProperty, sap.ui.model.FilterOperator.Contains, vValue)
            );
          }
        });
      }
    },

    /*
     * Fires on icon tab select
     * @public
     */
    onIconTabSelect() {
      if (this._oViewModel.getProperty("/selectedTab") !== this.constants.ICON_TAB_KEYS.UPLOAD_FILE) {
        this._checkCDMFilter();
       // this.onSearch();
      }
    },

    /**
     * Fires on token update
     * @param {object} oEvent - sap.ui.base.Event
     * @public
     */
    onTokenUpdate(oEvent) {
      const sPath = oEvent.getSource().getAggregation("tokenizer").getBindingInfo("tokens").path;
      const aTokens = this._oViewModel.getProperty(sPath);

      if (oEvent.getParameter("type") === Tokenizer.TokenChangeType.Removed) {
        const sKey = oEvent.getParameter("removedTokens")[0].getProperty("key");
        this._removeToken(aTokens, sKey);
      } else {
        oEvent.getParameter("addedTokens").forEach(oToken => {
          const oSelectedItem = oEvent.getSource().getSuggestionItems().find(item =>
            item.getKey() === oToken.getKey()
          );

          aTokens.push({
            key: oToken.getKey(),
            text: oToken.getText(),
            description: oSelectedItem?.getAdditionalText()
          });
        });
      }

      this._oViewModel.refresh(true);
    },

    /**
     * Fires on project suggest
     * @param {object} oEvent - sap.ui.base.Event
     * @public
     */
    onSuggestItems(oEvent) {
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
     * Fires on project suggest
     * @param {object} oEvent - sap.ui.base.Event
     * @public
     */
    onProjectIdSuggestItems(oEvent, bStaged) {
      const sValue = oEvent.getParameter("suggestValue");
      const oFilter = new Filter({
        filters: [
          new Filter({ path: "projectID", operator: FilterOperator.Contains, value1: sValue, caseSensitive: !bStaged }),
          new Filter({ path: "projectName", operator: FilterOperator.Contains, value1: sValue, caseSensitive: !bStaged })
        ],
        and: false
      });

      const oBinding = oEvent.getSource().getBinding("suggestionItems");
      oBinding.filter(oFilter);
    },

    /**
     * Fires on project press
     * @param {object} oEvent - sap.ui.base.Event
     * @public
     */
    onProjectPress(oEvent) {
      // The staged-projects rows bind to the adhoc Requests entity (OData V2),
      // whose project key property is "ProjectID" (capitalised).
      const sProjectID = oEvent.getParameter("listItem").getBindingContext().getProperty("ProjectID");

      this.getRouter().navTo(this.constants.ROUTES.DETAIL, { projectID: sProjectID });
    },

    /**
     * Handles search by building filters from view model.
     * @public
     */
    onSearch() {
      this._oTableCache = null;
      const sSelectedKey = this._oViewModel.getProperty("/selectedTab");
      if (sSelectedKey === this.constants.ICON_TAB_KEYS.AUDIT_LOG_PROJECTS) {
        this._getAuditLogSmartTable()?.rebindTable();
        return;
      }
      const bStagedProjects = this._oViewModel.getProperty("/selectedTab") === this.constants.ICON_TAB_KEYS.STAGED_PROJECTS;
      const oBindingItems = this._getTable().getBinding("items");
      if (!oBindingItems && !bStagedProjects) {
        return;
      }

      const aFilters = [];
      const oFilters = this._oViewModel.getProperty("/filters");

      if (oFilters.opportunityID) {
        aFilters.push(new Filter({
          path: "opportunityID",
          operator: FilterOperator.StartsWith,
          value1: oFilters.opportunityID,
          caseSensitive: false
        }));
      }

      if (oFilters.projectName) {
        aFilters.push(new Filter({
          path: "projectName",
          operator: FilterOperator.Contains,
          value1: oFilters.projectName,
          caseSensitive: !bStagedProjects
        }));
      }

      const oFilterMap = {
        projectID: { filterProperty: "projectID", useToken: true },
        soldTo: { filterProperty: bStagedProjects ? "SAPCustomerID" : "customer", useToken: true },
        billTo: { filterProperty: bStagedProjects ? "billToS4" : "billTo", useToken: true },
        serviceOrgs: { filterProperty: "organizationID" },
        CDMs: { filterProperty: "clientDeliveryMarket" },
        currencies: { filterProperty: "currency" }
      };

      if (bStagedProjects) {
        oFilterMap.transactionTypes = { filterProperty: "transactionType" };
        oFilterMap.statuses = { filterProperty: "status" };
      }

      for (const sKey in oFilterMap) {
        for (const item of oFilters[sKey]) {
          const sValue = oFilterMap[sKey].useToken ? item.key : item;
          aFilters.push(new Filter(oFilterMap[sKey].filterProperty, FilterOperator.EQ, sValue));
        }
      }

      if (oFilters.fromDate && oFilters.toDate && bStagedProjects) {
        aFilters.push(new Filter("createdAt", FilterOperator.BT, oFilters.fromDate.toISOString(), oFilters.toDate.toISOString()));
      }

      if (oFilters.lastWorked && bStagedProjects) {
        aFilters.push(new Filter("modifiedBy", FilterOperator.Contains, oFilters.lastWorked));
      }

      if (bStagedProjects) {
        const sSubmittedBy = (oFilters.submittedBy || "").trim();
        const sProjectManager = (oFilters.projectManager || "").trim();
        const sProjectPartner = (oFilters.projectPartner || "").trim();

        // if (!sSubmittedBy && !sProjectManager && !sProjectPartner) {
        //   MessageBox.error(this.getResourceBundle().getText("MANDATORY_USER_FILTER_ERR_MSG"));
        //   return;
        // }

        if (this._sLoggedInUser) {
          const aMismatch = [];
          if (sSubmittedBy && sSubmittedBy !== this._sLoggedInUser) { aMismatch.push(this.getResourceBundle().getText("SUBMITTED_BY_LBL")); }
          if (sProjectManager && sProjectManager !== this._sLoggedInUser) { aMismatch.push(this.getResourceBundle().getText("PROJECT_MANAGER_LBL")); }
          if (sProjectPartner && sProjectPartner !== this._sLoggedInUser) { aMismatch.push(this.getResourceBundle().getText("PROJECT_PARTNER_LBL")); }

          if (aMismatch.length > 0) {
            MessageBox.error(this.getResourceBundle().getText("USER_ID_MISMATCH_ERR_MSG", [aMismatch.join(", ")]));
            return;
          }
        }

        if (sSubmittedBy) { aFilters.push(new Filter("createdBy", FilterOperator.EQ, sSubmittedBy)); }
        if (sProjectManager) { aFilters.push(new Filter("projectManagerID", FilterOperator.EQ, sProjectManager)); }
        if (sProjectPartner) { aFilters.push(new Filter("projectPartnerID", FilterOperator.EQ, sProjectPartner)); }
      }

      if (!bStagedProjects && aFilters.length === 0) {
        MessageToast.show(this.getResourceBundle().getText("MANDATORY_FILTER_ERR_MSG"));
        return;
      }

      if (!bStagedProjects && oBindingItems.bSuspended) {
        oBindingItems.resume();
      }
      //added : Filters input by user were not working
      //1121413 - CPVT S4 completed project
      if (aFilters) {
        this._getFilterBarControl().setFilterData({
          _CUSTOM: {
            "filters": aFilters
          }
        }, true);
        if (bStagedProjects) {
          this._getSmartTableControl().rebindTable();
        }
      }
      //End
      if (oBindingItems) {
        oBindingItems.filter(aFilters);
        oBindingItems.refresh();
      }

      // Added WP:Mahak 2026-04-29 : Fetch project data when a projectID filter is active in staged projects tab
      if (bStagedProjects) {
        this._fetchSelectedProjectData(oFilters.projectID);
      }
    },

    /**
     * Clears all applied filters in the dashboard filter bar and resets the view model's filter state.
     * Also removes any filters applied to the projects table, displaying all items again.
     * @public
     */
    onClearFilters() {
      this._oViewModel.setProperty("/filters", {
        soldTo: [],
        opportunityID: "",
        serviceOrgs: [],
        CDMs: [],
        projectName: "",
        billTo: [],
        currencies: [],
        receiveDate: null,
        transactionTypes: [],
        lastWorked: [],
        statuses: [],
        projectID: [],
        submittedBy: this._sLoggedInUser || "",
        projectManager: "",
        projectPartner: ""
      });

      this.onSearch();
    },

    /**
     * Fires on project suggest
     * @param {object} oEvent - sap.ui.base.Event
     * @public
     */
    onSuggestProject(oEvent) {
      const sSelectedKey = this._oViewModel.getProperty("/selectedTab");
      if (sSelectedKey === this.constants.ICON_TAB_KEYS.AUDIT_LOG_PROJECTS) {
        this.byId("idAuditLogSmartTable")?.rebindTable();
        return;
      }

      const sValue = oEvent.getParameter("suggestValue");
      const oFilter = new Filter({
        path: "projectName",
        operator: FilterOperator.Contains,
        value1: sValue,
        caseSensitive: false
      });

      const oBinding = oEvent.getSource().getBinding("suggestionItems");
      oBinding.filter(oFilter);
    },

    /**
     * Fires on opportunity suggest
     * @param {object} oEvent - sap.ui.base.Event
     * @public
     */
    onSuggestOpportunity(oEvent) {
      const sValue = oEvent.getParameter("suggestValue");
      const oFilter = new Filter({
        path: "opportunityID",
        operator: FilterOperator.StartsWith,
        value1: sValue,
        caseSensitive: false
      });

      const oBinding = oEvent.getSource().getBinding("suggestionItems");
      oBinding.filter(oFilter);
    },

    /**
     * Fires on edit press
     * @param {object} oEvent - sap.ui.base.Event
     * @public
     */
    onEditProject(oEvent) {
      const oData = oEvent.getParameter("listItem").getBindingContext().getObject({ expand: "workPackages" });

      this._oViewModel.setProperty("/editProject", {
        projectID: oData.projectID,
        projectName: oData.projectName,
        opportunityID: oData.opportunityID,
        transactionType: "",
        workPackages: oData.workPackages.filter(oWorkPackage => !oWorkPackage.closureReason) || []
      });

      if (!this._oEditDialog) {
        this._oEditDialog = this.loadFragment({
          name: "com.vistra.bapa.adhocwp.view.fragments.InitiateProjectChangeDialog"
        });
      }

      this._oEditDialog.then(oDialog => {
        this.getView().addDependent(oDialog);
        oDialog.open();
      });
    },

    /**
     * Fires on submit project change
     * @param {object} oEvent - sap.ui.base.Event
     * @public
     */
    onSubmitProjectChange() {
      try {
        const oProject = this._oViewModel.getProperty("/editProject");

        // Downsell WP transaction type
        if (oProject.transactionType !== this.constants.TRANSACTION_TYPES.CHANGE.KEY) {
          this._initiateDownsellWP();
          return;
        }

        // Change transaction type
        this._oViewModel.setProperty("/pageBusy", true);

        const oPayload = {
          opportunityID: oProject.opportunityID,
          projectID: oProject.projectID
        };

        const oPromise = this.executeAction(oPayload, this.constants.APIS.CHANGE_PROJECT_ACTION);
        oPromise.then(oResponse => {
          this.getRouter().navTo(this.constants.ROUTES.WIZARD, { opportunityID: oResponse.opportunityID, projectID: oResponse.projectID });
          this._oViewModel.setProperty("/pageBusy", false);
        });

        oPromise.catch(oError => {
          this._handleError(oError, this.getResourceBundle().getText("PROJECT_CHANGE_ERR_MSG"));
        });
      } catch (oError) {
        this._handleError(oError);
      }
    },

    /**
     * Fires on submit press for downsell
     * @param {object} oEvent - sap.ui.base.Event
     * @public
     */
    onSubmit(oEvent) {
      // validate downsell closure reason + effective date first
      try {
        const oProject = oEvent.getSource().getBindingContext().getObject();

        const bDownsellProject = oProject.transactionType === this.constants.TRANSACTION_TYPES.DOWNSELL_PROJECT.KEY;

        if (bDownsellProject && (!oProject.closureReason || !oProject.effectiveDate)) {
          MessageBox.error(this.getResourceBundle().getText("DOWNSELL_PROJECT_VALIDATION_ERR_MSG"));
          return;
        }

        if (!bDownsellProject) {
          let bValid = true;
          this.byId("idWorkPackagesEditDownsellTable").getItems().forEach(oItem => {
            const oWorkPackage = oItem.getBindingContext().getObject();
            if (!oWorkPackage.closureReason || !oWorkPackage.effectiveDate) {
              bValid = false;
            }
          });

          if (!bValid) {
            MessageBox.error(this.getResourceBundle().getText("DOWNSELL_REASON_ERR_MSG"));
            return;
          }
        }

        this._oViewModel.setProperty("/pageBusy", true);

        const oPayload = {
          opportunityID: oProject.opportunityID,
          projectID: oProject.projectID
        };

        const oPromise = this.executeAction(oPayload, this.constants.APIS.SUBMIT_ACTION);
        oPromise.then(() => {
          MessageBox.success(this.getResourceBundle().getText("SUBMIT_SUCCESS_MSG"), {
            onClose: () => {
              this.onCancelEditDownsell();
              this.onSearch();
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
     * Fires on edit change dialog cancel press
     * @public
     */
    onCancelEdit() {
      this._getWorkPackageEditTable().removeSelections();

      this._oEditDialog.then(oDialog => {
        oDialog.close();
      });
    },

    /**
     * Fires on edit downsell dialog cancel press
     * @public
     */
    onCancelEditDownsell() {
      this._oEditDownsellDialog.then(oDialog => {
        oDialog.close();
      });
    },

    /**
     * Adds project filters and sorter before binding the Audit Log table.
     * @param {sap.ui.base.Event} oEvent - SmartTable beforeRebindTable event
     * @public
    */
    onBeforeRebindAuditLog(oEvent) {
      const oBindingParams = oEvent.getParameter("bindingParams");
      const aExistingFilters = oBindingParams.filters || [];
      const aAppFilters = this._buildAuditLogProjectFilters(this._oViewModel.getProperty("/filters"));

      oBindingParams.filters = aExistingFilters.concat(aAppFilters);
      oBindingParams.sorter = [new sap.ui.model.Sorter("modifiedAt", true)];
      oBindingParams.parameters = oBindingParams.parameters || {};
      oBindingParams.parameters.expand = "project($select=projectName)";
    },

    /**
     * Fires on before rebind of S4 table
     * @param {object} oEvent - sap.ui.base.Event
     * @public
     */
    onBeforeRebindS4(oEvent) {
      const oBindingParams = oEvent.getParameter("bindingParams");
      oBindingParams.parameters.expand = "workPackages";
    },

    /**
     * Fires on download template
     * @public
     */
    onDownloadTemplate() {
      this._oViewModel.setProperty("/pageBusy", true);

      this.executeAction({}, this.constants.APIS.DOWNLOAD_TEMPLATE)
        .then((res) => {
          const byteArray = new Uint8Array(Object.values(res));
          const blob = new Blob([byteArray], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          });

          const sURL = globalThis.URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = sURL;
          a.download = `${this.getResourceBundle().getText("DOWNLOAD_FILENAME")}.xlsx`;
          a.click();
          globalThis.URL.revokeObjectURL(sURL);

          MessageToast.show(this.getResourceBundle().getText("DOWNLOAD_SUCCESS_MSG"));
          this._oViewModel.setProperty("/pageBusy", false);
        })
        .catch((oError) => {
          MessageBox.error(this.getResourceBundle().getText("DOWNLOAD_FAILED_MSG"));
          this._oViewModel.setProperty("/pageBusy", false);
        });
    },

    // Added WP:Mahak 2026-04-28
    /**
     * Fires on Create WP button press in Staged Projects footer.
     * Passes the project data fetched during the last Go/search into the
     * shared dashboardModel so the Workpackage controller can read it.
     * @public
     */
    onCreateWP() {
      this._oViewModel.setProperty("/selectedProjectData", this._oSelectedProjectData || null);
      this.getRouter().navTo(this.constants.ROUTES.WORKPACKAGE);
    },

    /* =========================================================== */
    /* ==================== PRIVATE METHODS ====================== */
    /* =========================================================== */

    // Added WP:Mahak 2026-04-29
    /**
     * Fetches the full Projects record for the given projectID tokens via the V2 model and
     * stores the first result in this._oSelectedProjectData.
     * Clears the stored value when no projectID tokens are provided.
     * @param {Array} aProjectIDTokens - Array of {key, text} token objects from the projectID filter
     * @private
     */
    _fetchSelectedProjectData(aProjectIDTokens) {
      // if (!aProjectIDTokens || aProjectIDTokens.length === 0) {
      //   this._oSelectedProjectData = null;
      //   return;
      // }

      // const sProjectID = aProjectIDTokens[0].key;

      // projectV2 (OData v2) cannot reach AdhocRequests — that entity lives in the v4 adhoc service.
      // const oModel = this.getOwnerComponent().getModel("projectV2");
      // const oFilter = new Filter("projectID", FilterOperator.EQ, sProjectID);
      // oModel.read("/AdhocRequests", {
      //   // filters: [oFilter],
      //   success: (oData) => {
      //     this._oSelectedProjectData = oData.results && oData.results.length > 0 ? oData.results[0] : null;
      //   },
      //   error: () => {
      //     this._oSelectedProjectData = null;
      //   }
      // });

      // requestContexts(...) is an OData V4 API, so fetch through the V4 "adhocwp" model.
      const oAdhocModel = this.getOwnerComponent().getModel("adhocwpV2");
      const oListBinding = oAdhocModel.bindList("/Requests", null, null, null, { $$groupId: "$direct" });
      oListBinding.requestContexts(0, Infinity).then((aContexts) => {
        this._oSelectedProjectData = aContexts.length > 0 ? aContexts.map(oCtx => oCtx.getObject()) : null;
      }).catch(() => {
        this._oSelectedProjectData = null;
      });
    },

    /**
     * Fires on route matched
     * @param {object} oEvent - sap.ui.base.Event
     * @private
     */
    _onRouteMatched() {
    },

    /**
     * Set default sorter
     * @private
     */
    _setDefaultSorter() {
      const oSmartTable = this._getSmartTableControl();

      oSmartTable.applyVariant({
        sort: {
          sortItems: [{
            columnKey: "createdAt",
            operation: "Descending"
          }]
        }
      });
    },

    /**
     * Initiate downsell WP
     * @private
     */
    _initiateDownsellWP() {
      try {
        const aSelectedContexts = this._getWorkPackageEditTable().getSelectedContexts() || [];
        const oProject = this._oViewModel.getProperty("/editProject");
        const bDownsellProject = oProject.transactionType === this.constants.TRANSACTION_TYPES.DOWNSELL_PROJECT.KEY;

        if (!bDownsellProject && aSelectedContexts.length === 0) {
          MessageBox.error(this.getResourceBundle().getText("DOWNSELL_SELECT_ERR_MSG"));
          return;
        }

        if (bDownsellProject && (!oProject.closureReason || !oProject.effectiveDate)) {
          MessageBox.error(this.getResourceBundle().getText("DOWNSELL_PROJECT_VALIDATION_ERR_MSG"));
          return;
        }

        const oDateFormat = DateFormat.getDateInstance({
          pattern: "yyyy-MM-dd"
        });

        const aWorkPackages = [];

        if (!bDownsellProject) {
          let bValidClosureReason = true;
          aSelectedContexts.forEach(oContext => {
            const oWorkPackage = oContext.getObject();
            if (!oWorkPackage.closureReason || !oWorkPackage.effectiveDate) {
              bValidClosureReason = false;
            }

            aWorkPackages.push({
              workPackageID: oWorkPackage.workPackageID,
              closureReason: oWorkPackage.closureReason,
              effectiveDate: oDateFormat.format(oWorkPackage.effectiveDate)
            });
          });

          if (!bValidClosureReason) {
            MessageBox.error(this.getResourceBundle().getText("DOWNSELL_REASON_ERR_MSG"));
            return;
          }
        }

        this._oViewModel.setProperty("/pageBusy", true);

        const oPayload = {
          opportunityID: oProject.opportunityID,
          projectID: oProject.projectID,
          workPackages: aWorkPackages,
          closureReason: bDownsellProject ? oProject.closureReason : "",
          effectiveDate: bDownsellProject ? oDateFormat.format(oProject.effectiveDate) : null,
          transactionType: oProject.transactionType
        };

        const oPromise = this.executeAction(oPayload, this.constants.APIS.DOWNSELL_PROJECT_ACTION);
        oPromise.then(() => {
          this.onCancelEdit();
          this.onSearch();
          MessageToast.show(this.getResourceBundle().getText("DOWNSELL_WP_SUCCESS_MSG"));
          this._oViewModel.setProperty("/pageBusy", false);
        });

        oPromise.catch(oError => {
          this._handleError(oError, this.getResourceBundle().getText("DOWNSELL_ERR_MSG"));
        });
      } catch (oError) {
        this._handleError(oError);
      }
    },

    /**
     * Set default filters depending on startup params
     * @param {string} sMode - Mode
     * @private
     */
    _setDefaultFilters(sMode) {
      const aInProgressFilters = [this.constants.STATUSES.NEW.KEY, this.constants.STATUSES.DRAFT.KEY, this.constants.STATUSES.REJECTED.KEY, this.constants.STATUSES.SUBMITTED.KEY];
      switch (sMode) {
        case this.constants.MODES.CREATE:
          this._oViewModel.setProperty("/filters/transactionTypes", [this.constants.TRANSACTION_TYPES.NEW.KEY, this.constants.TRANSACTION_TYPES.UPSELL_CDM.KEY]);
          this._oViewModel.setProperty("/filters/statuses", aInProgressFilters);
          break;
        case this.constants.MODES.CHANGE:
          this._oViewModel.setProperty("/filters/transactionTypes",
            [this.constants.TRANSACTION_TYPES.DOWNSELL_WP.KEY, this.constants.TRANSACTION_TYPES.DOWNSELL_PROJECT.KEY,
            this.constants.TRANSACTION_TYPES.UPSELL.KEY, this.constants.TRANSACTION_TYPES.CHANGE.KEY]);
          this._oViewModel.setProperty("/filters/statuses", aInProgressFilters);
          break;
        default:
          break;
      }
    },

    /**
    * Remove object from array based on key field
    * @param {Array} aTokens - Array of filter tokens with key and text property
    * @param {string} sKey - Key of filter to be removed
    * @private
    */
    _removeToken(aTokens, sKey) {
      for (let i = 0; i < aTokens.length; i++) {
        if (aTokens[i].key === sKey) {
          aTokens.splice(i, 1);
        }
      }
    },

    /**
     * Returns the Dashboard projects table control.
     * @returns {object} - sap.m.Table
     * @private
     */
    _getTable() {
      if (this._oTableCache) {
        return this._oTableCache;
      }

      const sSelectedTab = this._oViewModel.getProperty("/selectedTab");
      this._oTableCache = sSelectedTab === this.constants.ICON_TAB_KEYS.STAGED_PROJECTS ? this.byId("idDashboardProjectsTable") : this.byId("idDashboardS4ProjectsTable");
      return this._oTableCache;
    },

    /**
     * Get smart filter bar
     * @returns {object} - sap.ui.comp.smartFilterBar.SmartFilterBar
     * @private
     */
    _getFilterBarControl() {
      return this.byId("idSmartFilterBar");
    },

    /**
     * Get staged projects smart table
     * @returns {object} - sap.ui.comp.smarttable.SmartTable
     * @private
     */
    _getSmartTableControl() {
      return this.byId("idStageTableSmartTable");
    },

    /**
     * Get work package edit table
     * @returns {object} - sap.m.Table
     * @private
     */
    _getWorkPackageEditTable() {
      return this.byId("idWorkPackagesEditTable");
    },

    /**
     * Build OData V2 filters for the Audit Log (Projects) worklist.
     * @param {object} oFilterState - Current dashboard filter state (/filters)
     * @returns {sap.ui.model.Filter[]} - Array of filters to apply
     * @private
    */
    _buildAuditLogProjectFilters(oFilterState) {
      const aFilters = [];

      oFilterState.soldTo.forEach(oToken => {
        aFilters.push(new Filter("project/SAPCustomerID", FilterOperator.EQ, oToken.key));
      });

      oFilterState.billTo.forEach(oToken => {
        aFilters.push(new Filter("project/billTo", FilterOperator.EQ, oToken.key));
      });

      oFilterState.projectID.forEach(oToken => {
        aFilters.push(new Filter("project_projectID", FilterOperator.EQ, oToken.key));
      });

      if (oFilterState.opportunityID) {
        aFilters.push(new Filter("project/opportunityID", FilterOperator.StartsWith, oFilterState.opportunityID));
      }

      oFilterState.serviceOrgs.forEach(sOrg => {
        aFilters.push(new Filter("project/organizationID", FilterOperator.EQ, sOrg));
      });

      oFilterState.CDMs.forEach(sCdm => {
        aFilters.push(new Filter("project/clientDeliveryMarket", FilterOperator.EQ, sCdm));
      });

      if (oFilterState.projectName) {
        aFilters.push(new Filter("project/projectName", FilterOperator.Contains, oFilterState.projectName));
      }

      oFilterState.currencies.forEach(sCurr => {
        aFilters.push(new Filter("project/currency", FilterOperator.EQ, sCurr));
      });

      return aFilters;
    },

    /**
     * Check that CDM filter exists in staged
     * @private
    */
    _checkCDMFilter() {
      const sSelectedTab = this._oViewModel.getProperty("/selectedTab");

      if (sSelectedTab !== this.constants.ICON_TAB_KEYS.STAGED_PROJECTS) {
        return;
      }

      const oMultiComboBox = this.byId("idCDMStageMultiComboBox");

      let aCDMFilters = oMultiComboBox.getSelectedKeys();
      if (aCDMFilters.length > 0) {
        const oKeySet = new Set(
          oMultiComboBox.getItems().map(oItem => oItem.getKey())
        );

        oMultiComboBox.setSelectedKeys(aCDMFilters.filter(value => oKeySet.has(value)));
      }
    },

    /**
     * Get the Audit Log SmartTable control.
     * @returns {sap.ui.comp.smarttable.SmartTable} - SmartTable instance
     * @private
    */
    _getAuditLogSmartTable() {
      return this.byId("idAuditLogSmartTable");
    },

    _getS4SmartTable() {
      return this.byId("idS4ProjectsSmartTable");
    }
  });
});
