/**
 * DebugHelper.js
 * Simple script to help debug global variable availability
 */

// Add this to check if variables are loaded
window.addEventListener('DOMContentLoaded', function() {
    console.log('=== DEBUG HELPER ===');
    console.log('🔍 Checking global variables availability:');
    
    const globalVars = [
        'simVersions',
        'obsData', 
        'simData',
        'wells',
        'centerLat',
        'centerLon',
        'tipoColors'
    ];
    
    globalVars.forEach(varName => {
        const exists = typeof window[varName] !== 'undefined';
        const type = typeof window[varName];
        const isArray = Array.isArray(window[varName]);
        const length = isArray ? window[varName].length : 'N/A';
        
        console.log(`📋 ${varName}:`, {
            exists,
            type,
            isArray,
            length,
            value: exists ? window[varName] : 'undefined'
        });
    });
    
    console.log('=== END DEBUG ===');
});

// Also check immediately 
console.log('🔧 DebugHelper loaded, immediate check:');
console.log('simVersions:', typeof simVersions !== 'undefined' ? simVersions : 'undefined'); 