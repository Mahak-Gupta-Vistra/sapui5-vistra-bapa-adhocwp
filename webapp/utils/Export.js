sap.ui.define(["sap/ui/export/Spreadsheet", "sap/m/MessageBox"], function (Spreadsheet, MessageBox) {
    "use strict";
    return {
        /**
         * Handles beforeExport event
         * @param {object} oEvent - sap.ui.base.Event
         * @public
         */
        async onBeforeExport(oEvent) {
            oEvent.preventDefault();

            const oExportSettings = oEvent.getParameter("exportSettings");
            if (!oExportSettings?.dataSource?.dataUrl) {
                MessageBox.error(this.getResourceBundle()?.getText("EXPORT_ERR_NO_URL"));
                return;
            }

            const sFullUrl = oExportSettings.dataSource.dataUrl;

            this._oViewModel.setProperty("/pageBusy", true);

            try {
                const aData = await this.fetchData(sFullUrl) || [];

                if (aData.length === 0) {
                    MessageBox.error(this.getResourceBundle()?.getText("EXPORT_DATA_ERR_MSG"));
                    return;
                }

                // format data
                for (const oData of aData) {
                    if (oData.createdAt) {
                        const aMatch = oData.createdAt.match(/\/Date\((\d+)([+-]\d{4})?\)\//);

                        if (aMatch) {
                            const iTimestamp = Number.parseInt(aMatch[1], 10);
                            oData.createdAt = new Date(iTimestamp);
                        } else {
                            oData.createdAt = "";
                        }
                    }
                    const transType = (oData.transactionType === "Upsell_WP")? "Upsell" : oData.transactionType;
                    oData.transactionType = this.constants.TRANSACTION_TYPES[transType.toUpperCase()].DESC;
                    oData.om = this.formatter.formatOmFromServiceOrg(oData.organizationID) || "";
                    oData.dataSource = this.formatter.formatDataSource(oData.dataSource) || "";
                    oData.status = this.formatter.formatStatusText(oData.status) || "";
                }

                oExportSettings.dataSource = aData;

                const oSheet = new Spreadsheet(oExportSettings);
                oSheet.build().finally(() => oSheet.destroy());

            } catch (oError) {
                MessageBox.error(this.getResourceBundle()?.getText("EXPORT_ERR_MSG"));
            } finally {
                this._oViewModel.setProperty("/pageBusy", false);
            }
        },

        /**
         * Prepares Excel export rows and columns for the Audit Log table.
         * @param {object} oEvent - sap.ui.base.Event
         * @public
         */
        async onBeforeExportAuditLog(oEvent) {
            oEvent.preventDefault();
            const oEdmType = sap.ui.export.EdmType;

            const oAuditLogInnerTable = this.byId("idAuditLogDashboardTable");
            const oAuditLogItemsBinding = oAuditLogInnerTable?.getBinding("items");
            if (!oAuditLogItemsBinding) { return; }

            const iTotalLength = oAuditLogItemsBinding.getLength();
            await new Promise((fnResolve) => {
                oAuditLogItemsBinding.attachEventOnce("dataReceived", fnResolve);
                oAuditLogItemsBinding.getContexts(0, iTotalLength);
            });

            const aAuditLogContexts = oAuditLogItemsBinding.getContexts(0, oAuditLogItemsBinding.getLength());

            const fnConvertToArray = vValue => {
                if (Array.isArray(vValue)) { return vValue; }
                if (typeof vValue === "string" && vValue.trim()) {
                    try { return JSON.parse(vValue); } catch (oErr) { }
                }
                return [];
            };

            const aExportRows = aAuditLogContexts.map((oContext) => {
                const oRowData = oContext.getObject() || {};
                const aFieldList = fnConvertToArray(oRowData.fields);
                const sProjectName = oContext.getProperty("project/projectName") ?? "";

                return {
                    ProjectName: sProjectName,
                    Field: this.formatter.formatFields(aFieldList, this.constants.PROPERTIES.FIELD_DESC) || "",
                    ChangeType: oRowData.changeType || "",
                    NewValue: this.formatter.formatFields(aFieldList, this.constants.PROPERTIES.NEW_VALUE) || "",
                    PreviousValue: this.formatter.formatFields(aFieldList, this.constants.PROPERTIES.OLD_VALUE) || "",
                    Date: this.formatter.formatDate(oRowData.modifiedAt),
                    ChangedBy: oRowData.changedBy || ""
                };
            });

            const aColumns = [
                { label: this.getResourceBundle().getText("PROJECT_COL"), property: "ProjectName", type: oEdmType.String },
                { label: this.getResourceBundle().getText("FIELD_COL"), property: "Field", type: oEdmType.String },
                { label: this.getResourceBundle().getText("CHANGE_TYPE_COL"), property: "ChangeType", type: oEdmType.String },
                { label: this.getResourceBundle().getText("NEW_VALUE_COL"), property: "NewValue", type: oEdmType.String },
                { label: this.getResourceBundle().getText("PREVIOUS_VALUE_COL"), property: "PreviousValue", type: oEdmType.String },
                { label: this.getResourceBundle().getText("DATE_COL"), property: "Date", type: oEdmType.String },
                { label: this.getResourceBundle().getText("CHANGED_BY_COL"), property: "ChangedBy", type: oEdmType.String }
            ];

            const oSpreadsheetSettings = {
                workbook: { columns: aColumns },
                dataSource: aExportRows,
                fileName: `${this.getResourceBundle().getText("AUDIT_LOG_EXPORT_FILENAME")}.xlsx`
            };

            const oSpreadsheet = new Spreadsheet(oSpreadsheetSettings);
            oSpreadsheet.build().finally(() => oSpreadsheet.destroy());
        }
    };
});
