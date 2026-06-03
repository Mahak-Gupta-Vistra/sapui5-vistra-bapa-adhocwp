sap.ui.define([
    "com/vistra/bapa/adhocwp/utils/Constants",
    "sap/ui/core/library",
    "sap/m/library",
    "sap/ui/core/format/DateFormat"
], function (Constants, UILibrary, sapMLib, DateFormat) {
    "use strict";

    return {
        /**
         * Format status colour
         * @param {string} sStatus - Status
         * @returns {string} - sap.ui.core.ValueState
         * @public
         */
        formatStatusColour(sStatus) {
            const oValueState = UILibrary.ValueState;

            switch (sStatus) {
                case Constants.STATUSES.REJECTED.KEY:
                    return oValueState.Error;
                case Constants.STATUSES.NEW.KEY:
                case Constants.STATUSES.DRAFT.KEY:
                    return oValueState.Warning;
                case Constants.STATUSES.SUBMITTED.KEY:
                    return oValueState.Information;
                case Constants.STATUSES.APPROVED.KEY:
                case Constants.STATUSES.COMPLETED.KEY:
                    return oValueState.Success;
                default:
                    return oValueState.None;
            }
        },

        /**
         * Format status text
         * @param {string} sStatus - Status
         * @returns {string} - Status description
         * @public
         */
        formatStatusText(sStatus) {
            const oStatuses = {
                [Constants.STATUSES.NEW.KEY]: Constants.STATUSES.NEW.DESC,
                [Constants.STATUSES.DRAFT.KEY]: Constants.STATUSES.DRAFT.DESC,
                [Constants.STATUSES.SUBMITTED.KEY]: Constants.STATUSES.SUBMITTED.DESC,
                [Constants.STATUSES.APPROVED.KEY]: Constants.STATUSES.APPROVED.DESC,
                [Constants.STATUSES.COMPLETED.KEY]: Constants.STATUSES.COMPLETED.DESC,
                [Constants.STATUSES.REJECTED.KEY]: Constants.STATUSES.REJECTED.DESC,
                [Constants.STATUSES.CANCELLED.KEY]: Constants.STATUSES.CANCELLED.DESC
            };

            return oStatuses[sStatus] || sStatus;
        },

        /**
         * Format transaction type text
         * @param {string} sTransactionType - Transaction type
         * @returns {string} - Transaction type description
         * @public
         */
        formatTransactionTypeText(sTransactionType) {
            const oTransactionTypes = {
                [Constants.TRANSACTION_TYPES.NEW.KEY]: Constants.TRANSACTION_TYPES.NEW.DESC,
                [Constants.TRANSACTION_TYPES.UPSELL.KEY]: Constants.TRANSACTION_TYPES.UPSELL.DESC,
                [Constants.TRANSACTION_TYPES.UPSELL_CDM.KEY]: Constants.TRANSACTION_TYPES.UPSELL_CDM.DESC,
                [Constants.TRANSACTION_TYPES.DOWNSELL_WP.KEY]: Constants.TRANSACTION_TYPES.DOWNSELL_WP.DESC,
                [Constants.TRANSACTION_TYPES.DOWNSELL_PROJECT.KEY]: Constants.TRANSACTION_TYPES.DOWNSELL_PROJECT.DESC
            };

            return oTransactionTypes[sTransactionType] || sTransactionType;
        },

        /**
         * Format stage text
         * @param {string} sStage - Stage
         * @returns {string} - Stage description
         * @public
         */
        formatStageText(sStage) {
            const oStages = {
                [Constants.PROJECT_STAGES.PLANNING.KEY]: Constants.PROJECT_STAGES.PLANNING.DESC,
                [Constants.PROJECT_STAGES.PREPARATION.KEY]: Constants.PROJECT_STAGES.PREPARATION.DESC,
                [Constants.PROJECT_STAGES.EXECUTION.KEY]: Constants.PROJECT_STAGES.EXECUTION.DESC,
                [Constants.PROJECT_STAGES.COMPLETED.KEY]: Constants.PROJECT_STAGES.COMPLETED.DESC,
                [Constants.PROJECT_STAGES.CLOSED.KEY]: Constants.PROJECT_STAGES.CLOSED.DESC
            };

            return oStages[sStage] || sStage;
        },

        /**
         * Get button type of message manager
         * @param {Array} aMessages - Messages
         * @returns {string} - sap.m.MessageType
         * @public
         */
        getMessageType(aMessages) {
            let iErrors = 0;
            let iWarnings = 0;
            let iSuccess = 0;
            for (const oMessage of aMessages) {
                if (oMessage.type === UILibrary.MessageType.Error) {
                    iErrors++;
                } else if (oMessage.type === UILibrary.MessageType.Warning) {
                    iWarnings++;
                } else if (oMessage.type === UILibrary.MessageType.Success) {
                    iSuccess++;
                }
            }

            if (iErrors > 0) {
                return sapMLib.ButtonType.Negative;
            }

            if (iWarnings > 0) {
                return sapMLib.ButtonType.Critical;
            }

            if (iSuccess > 0) {
                return sapMLib.ButtonType.Success;
            }

            return sapMLib.ButtonType.Emphasized;
        },

        /**
         * Get button type of message manager
         * @param {Array} aMessages - Messages
         * @returns {string} - sap.m.MessageType
         * @public
         */
        getMessageIcon(aMessages) {
            let iErrors = 0;
            let iWarnings = 0;
            let iSuccess = 0;
            for (const oMessage of aMessages) {
                if (oMessage.type === UILibrary.MessageType.Error) {
                    iErrors++;
                } else if (oMessage.type === UILibrary.MessageType.Warning) {
                    iWarnings++;
                } else if (oMessage.type === UILibrary.MessageType.Success) {
                    iSuccess++;
                }
            }

            if (iErrors > 0) {
                return Constants.VALUE_STATE_ICONS.ERROR;
            }

            if (iWarnings > 0) {
                return Constants.VALUE_STATE_ICONS.WARNING;
            }

            if (iSuccess > 0) {
                return Constants.VALUE_STATE_ICONS.SUCCESS;
            }

            return Constants.VALUE_STATE_ICONS.INFO;
        },

        /**
         * Format date
         * @param {string} sDate - Date
         * @returns {string} - Formatted date
         * @public
         */
        formatDate(sDate) {
            if (!sDate) {
                return "";
            }

            const oDateFormat = DateFormat.getDateInstance({
                pattern: "MMM dd, yyyy, h:mm:ss a"
            });
            return oDateFormat.format(new Date(sDate));
        },

        /**
        * Format payload date
        * @param {string} sDate - Date
        * @returns {string} - Formatted date
        * @public
        */
        formatDatePayload(sDate) {
            const num = Number(sDate);
            if (!Number.isFinite(num) || num <= 0) { return null; }

            const date = new Date(Date.UTC(1899, 11, 30) + num * 86400 * 1000);

            if (Number.isNaN(date.getTime())) { return null; }

            const oDateFormat = DateFormat.getDateInstance({
                pattern: "yyyy-MM-dd"
            });

            return oDateFormat.format(new Date(date));
        },

        /**
         * Formats the given data source key into a display-friendly string.
         *
         * @param {string} sDataSource - The raw data source identifier.
         * @returns {string} The formatted data source name
         */
        formatDataSource(sDataSource) {
            return Constants.DATA_SOURCES_FORMAT[sDataSource] || sDataSource;
        },

        /**
         * Format array fields
         * @param {Array} aFields - Fields
         * @param {string} sProperty - Property to format
         * @returns {string} - Formatted date
         * @public
         */
        formatFields(aFields, sProperty) {
            const fnGetStatusText = (sStatus) => {
                const oStatuses = {
                    [Constants.STATUSES.NEW.KEY]: Constants.STATUSES.NEW.DESC,
                    [Constants.STATUSES.DRAFT.KEY]: Constants.STATUSES.DRAFT.DESC,
                    [Constants.STATUSES.SUBMITTED.KEY]: Constants.STATUSES.SUBMITTED.DESC,
                    [Constants.STATUSES.APPROVED.KEY]: Constants.STATUSES.APPROVED.DESC,
                    [Constants.STATUSES.COMPLETED.KEY]: Constants.STATUSES.COMPLETED.DESC,
                    [Constants.STATUSES.REJECTED.KEY]: Constants.STATUSES.REJECTED.DESC,
                    [Constants.STATUSES.CANCELLED.KEY]: Constants.STATUSES.CANCELLED.DESC
                };

                return oStatuses[sStatus] || sStatus;
            };

            return aFields?.map(oField => {
                return fnGetStatusText(oField[sProperty]);
            }).join("\n");
        },

        /**
         * Check if project fields are editable
         * Not editable for upsell transaction types
         * N/A for downsell as user won't be in wizard
         * @param {string} sProjectTransactionType - Transaction type
         * @returns {boolean} - Editable
         * @public
         */
        isProjectEditable(sProjectTransactionType) {
            return sProjectTransactionType !== Constants.TRANSACTION_TYPES.UPSELL.KEY;
        },

        /**
         * Check if project stage/billto/shipto are editable
         * @param {string} sProjectTransactionType - Transaction type
         * @returns {boolean} - Editable
         * @public
         */
        isProjectStageEditable(sProjectTransactionType) {
            return sProjectTransactionType === Constants.TRANSACTION_TYPES.CHANGE.KEY;
        },

        /**
         * Check if WP fields are editable
         * Editable for new and change transaction types
         * Editable for upsell WP
         * @param {string} sProjectTransactionType - Project transaction type
         * @param {string} sWPTransactionType - WP transaction type
         * @returns {boolean} - Editable
         * @public
         */
        isWorkPackageEditable(sProjectTransactionType, sWPTransactionType) {
            if (sProjectTransactionType === Constants.TRANSACTION_TYPES.NEW.KEY || sProjectTransactionType === Constants.TRANSACTION_TYPES.CHANGE.KEY || sProjectTransactionType === Constants.TRANSACTION_TYPES.UPSELL_CDM.KEY) {
                return true;
            }

            if (sProjectTransactionType === Constants.TRANSACTION_TYPES.UPSELL.KEY) {
                return sWPTransactionType === Constants.TRANSACTION_TYPES.UPSELL.KEY;
            }

            return false;
        },

        /**
         * Check if service date fields are editable
         * Editable for new, upsell CDM, upsell service
         * Editable for change if processing status = Open
         * @param {string} sProjectTransactionType - Project transaction type
         * @param {string} sWPTransactionType - WP transaction type
         * @param {string} sStatus - Processing status
         * @returns {boolean} - Editable
         * @public
         */
        isServiceDateEditable(sProjectTransactionType, sWPTransactionType, sStatus) {
            if (sProjectTransactionType === Constants.TRANSACTION_TYPES.CHANGE.KEY && sStatus !== Constants.PROCESSING_STATUSES.OPEN.KEY) {
                return false;
            }

            return this.formatter.isWorkPackageEditable(sProjectTransactionType, sWPTransactionType);
        },

        /**
         * Check if pricing fields are editable
         * Editable for new, upsell
         * @param {string} sProjectTransactionType - Project transaction type
         * @param {string} sWPTransactionType - WP transaction type
         * @returns {boolean} - Editable
         * @public
         */
        isPricingEditable(sProjectTransactionType, sWPTransactionType) {
            if (sProjectTransactionType === Constants.TRANSACTION_TYPES.NEW.KEY || sProjectTransactionType === Constants.TRANSACTION_TYPES.UPSELL_CDM.KEY) {
                return true;
            }

            if (sProjectTransactionType === Constants.TRANSACTION_TYPES.UPSELL.KEY) {
                return sWPTransactionType === Constants.TRANSACTION_TYPES.UPSELL.KEY;
            }

            return false;
        },

        /**
         * Check if WP fields are editable
         * Editable for new and change transaction types
         * Editable for upsell WP
         * @param {string} sProjectTransactionType - Project transaction type
         * @param {string} sWPTransactionType - WP transaction type
         * @param {string} sProjectStage - Project stage
         * @returns {boolean} - Editable
         * @public
         */
        isConfirmEnabled(sProjectTransactionType, sWPTransactionType, sProjectStage) {
            if (sProjectStage === Constants.PROJECT_STAGES.PREPARATION.KEY || sProjectStage === Constants.PROJECT_STAGES.PLANNING.KEY) {
                return false;
            }

            return this.formatter.isWorkPackageEditable(sProjectTransactionType, sWPTransactionType);
        },

        /**
         * Format contract type description
         * @param {string} sContractID - Contract type ID
         * @returns {string} - Contract type description
         * @public
         */
        formatContractType(sContractID) {
            const oContractTypes = {
                [Constants.CONTRACT_TYPES.FIXED_PRICE.KEY]: Constants.CONTRACT_TYPES.FIXED_PRICE.DESC,
                [Constants.CONTRACT_TYPES.TIME_EXPENSE.KEY]: Constants.CONTRACT_TYPES.TIME_EXPENSE.DESC,
                [Constants.CONTRACT_TYPES.PERIODIC_SRV.KEY]: Constants.CONTRACT_TYPES.PERIODIC_SRV.DESC,
                [Constants.CONTRACT_TYPES.USAGE.KEY]: Constants.CONTRACT_TYPES.USAGE.DESC
            };

            return oContractTypes[sContractID] || sContractID;
        },

        /**
         * Returns the first two characters of the Service Org (organizationID) for the OM column.
         * @param {string} sOrganizationIdValue Organization ID string (Service Org)
         * @returns {string} First two characters or empty string if not available
         */
        formatOmFromServiceOrg(sOrganizationIdValue) {
            const sSafeOrganizationIdValue = (typeof sOrganizationIdValue === "string") ? sOrganizationIdValue : "";
            return sSafeOrganizationIdValue.substring(0, 2);
        },

        /**
         * Format description
         * @param {string} sID - ID
         * @param {Array} aVH - Array of ID and desc
         * @returns {string} - Description
         * @public
         */
        formatDescription(sID, aVH = []) {
            return aVH.find(oVH => oVH.ID === sID)?.Description ?? sID;
        },

        /**
       * Format description and ID
       * @param {string} sID - ID
       * @param {Array} aVH - Array of ID and desc
       * @returns {string} - Description
       * @public
       */
        formatDescriptionID(sID, aVH = []) {
            const oMatch = aVH.find(oVH => oVH.ID === sID);

            return oMatch ? `${oMatch.Description} (${oMatch.ID})` : sID;
        },

        /**
         * Check if Delete Draft button visible
         * @param {string} sStatus - Status
         * @param {string} sDataSource - Data source
         * @param {string} sTransactionType - Transaction type
         * @returns {boolean} - Visible
         * @public
         */
        isDeleteDraftVisible(sStatus, sDataSource, sTransactionType) {
            return (
                [Constants.STATUSES.DRAFT.KEY, Constants.STATUSES.NEW.KEY].includes(sStatus) &&
                sDataSource === Constants.DATA_SOURCES.EXCEL &&
                sTransactionType === Constants.TRANSACTION_TYPES.NEW.KEY
            );
        },

        /**
         * Format processing status
         * @param {string} sProcessingStatus - Status
         * @returns {string} - Description
         * @public
         */
        formatProcessingStatus(sProcessingStatus) {
            const oProcessingStatusByKey = Object.fromEntries(
                Object.values(Constants.PROCESSING_STATUSES)
                    .map(oStatus => [oStatus.KEY, oStatus.DESC])
            );

            return oProcessingStatusByKey[sProcessingStatus] || sProcessingStatus;
        },
    };
});
