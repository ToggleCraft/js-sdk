#!/usr/bin/env node

/**
 * ToggleCraft JavaScript SDK - Node.js Example
 *
 * This example demonstrates how to use the ToggleCraft SDK in a Node.js environment.
 *
 * Prerequisites:
 * - Install the ws package: npm install ws
 * - Have ToggleCraft server running at ws://localhost:8080
 */

import { ToggleCraftClient } from '../src/index.js';

// Configuration
const config = {
  websocketUrl: 'ws://localhost:8080/cable',
  projectKey: 'demo-project',
  environmentKey: 'development',
  enableCache: true,
  cacheAdapter: 'memory', // Use memory in Node.js
  debug: true
};

// Create client instance
const client = new ToggleCraftClient(config);

// Sample user context
const context = {
  user: {
    id: 'node-user-123',
    email: 'nodeuser@example.com',
    plan: 'enterprise',
    created_at: '2023-01-01',
    custom_attributes: {
      beta_tester: true,
      region: 'us-west'
    }
  },
  request: {
    ip: '192.168.1.1',
    country: 'US',
    user_agent: 'node.js'
  },
  device: {
    type: 'server',
    os: process.platform,
    version: process.version
  },
  custom: {
    server_id: 'node-1',
    deployment: 'production'
  }
};

// Event handlers
client.on('ready', () => {
  console.log('✅ Client ready - flags received');
  console.log('');

  // Demonstrate different flag evaluations
  demonstrateFlagEvaluation();
});

client.on('flagsUpdated', (flags) => {
  console.log(`📡 Flags updated - ${Object.keys(flags).length} flags received`);
  console.log('');

  // Re-evaluate on updates
  demonstrateFlagEvaluation();
});

client.on('error', (error) => {
  console.error('❌ Error:', error.message);
});

client.on('disconnected', () => {
  console.log('🔌 Disconnected from server');
});

client.on('reconnecting', () => {
  console.log('🔄 Reconnecting...');
});

// Function to demonstrate flag evaluation
function demonstrateFlagEvaluation() {
  console.log('='.repeat(50));
  console.log('FLAG EVALUATIONS');
  console.log('='.repeat(50));
  console.log('');

  // Get all flag keys
  const flagKeys = client.getAllFlagKeys();

  if (flagKeys.length === 0) {
    console.log('No flags available');
    return;
  }

  // Evaluate each flag
  flagKeys.forEach(flagKey => {
    const metadata = client.getFlagMetadata(flagKey);
    console.log(`📌 Flag: ${flagKey}`);
    console.log(`   Type: ${metadata.type}`);

    switch (metadata.type) {
      case 'boolean':
        const isEnabled = client.isEnabled(flagKey, context, false);
        console.log(`   Value: ${isEnabled ? '✅ ENABLED' : '❌ DISABLED'}`);
        break;

      case 'multivariate':
        const variant = client.getVariant(flagKey, context);
        console.log(`   Variant: ${variant || 'none'}`);
        if (metadata.variants) {
          console.log(`   Available: ${metadata.variants.map(v => v.key).join(', ')}`);
        }
        break;

      case 'percentage':
        const isInPercentage = client.isInPercentage(flagKey, context, false);
        const percentage = client.getPercentage(flagKey);
        console.log(`   Rollout: ${percentage}%`);
        console.log(`   User Status: ${isInPercentage ? '✅ INCLUDED' : '❌ EXCLUDED'}`);
        break;
    }

    console.log('');
  });

  console.log('='.repeat(50));
  console.log('');
}

// Example of using flags in application logic
function applicationLogic() {
  // Boolean flag example
  if (client.isEnabled('new-checkout-flow', context)) {
    console.log('🛒 Using new checkout flow');
    // Implement new checkout logic
  } else {
    console.log('🛒 Using legacy checkout flow');
    // Implement legacy checkout logic
  }

  // Multivariate flag example
  const theme = client.getVariant('ui-theme', context, 'light');
  switch (theme) {
    case 'dark':
      console.log('🌙 Using dark theme');
      break;
    case 'light':
      console.log('☀️ Using light theme');
      break;
    case 'auto':
      console.log('🔄 Using auto theme');
      break;
  }

  // Percentage rollout example
  if (client.isInPercentage('experimental-feature', context)) {
    console.log('🧪 User has access to experimental feature');
    // Enable experimental feature
  } else {
    console.log('🔒 Experimental feature not available for this user');
  }
}

// Connect to ToggleCraft
async function main() {
  console.log('🚀 ToggleCraft Node.js SDK Example');
  console.log('');
  console.log('Configuration:');
  console.log(`  WebSocket URL: ${config.websocketUrl}`);
  console.log(`  Project: ${config.projectKey}`);
  console.log(`  Environment: ${config.environmentKey}`);
  console.log('');

  try {
    console.log('🔌 Connecting to ToggleCraft...');
    await client.connect();

    // Wait for ready state
    await client.waitForReady(5000);

    // Demonstrate application logic
    console.log('');
    console.log('APPLICATION LOGIC EXAMPLES:');
    console.log('-'.repeat(30));
    applicationLogic();
    console.log('');

    // Keep the process running
    console.log('✨ Client is running. Press Ctrl+C to exit.');
    console.log('');

    // Graceful shutdown
    process.on('SIGINT', () => {
      console.log('\n👋 Shutting down...');
      client.destroy();
      process.exit(0);
    });

  } catch (error) {
    console.error('❌ Failed to connect:', error.message);
    process.exit(1);
  }
}

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  if (client) {
    client.destroy();
  }
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  if (client) {
    client.destroy();
  }
  process.exit(1);
});

// Run the example
main();