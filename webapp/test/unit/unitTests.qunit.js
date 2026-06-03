/* global QUnit */
QUnit.config.autostart = false;

sap.ui.getCore().attachInit(function () {
	"use strict";

	sap.ui.require([
		"com/vistra/bapa/adhocwp/test/unit/AllTests"
	], function () {
		QUnit.start();
	});
});
