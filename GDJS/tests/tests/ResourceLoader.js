// @ts-check

/**
 * Tests for gdjs.ResourceLoader.
 */
describe('gdjs.ResourceLoader', () => {
  const delay = (ms) => new Promise((res) => setTimeout(res, ms));

  /** @typedef {{name: string, usedResources?: Array<ResourceReference>, type?: string, resourcesPreloading?: 'with-scene' | 'manually', resourcesUnloading?: 'with-scene' | 'at-last-instance-deletion', animations?: Array<any>, updateIfNotVisible?: boolean}} TestObjectResourceConfig */
  /**
   * @param {{name: string, usedResources: Array<ResourceReference>, objects?: Array<TestObjectResourceConfig>}} props
   * @returns {LayoutData}
   */
  const createSceneData = ({ name, usedResources, objects }) => {
    return {
      r: 0,
      v: 0,
      b: 0,
      mangledName: name,
      name,
      objects: objects
        ? objects.map((object) => ({
            type: '',
            variables: [],
            behaviors: [],
            effects: [],
            ...object,
          }))
        : [],
      objectsGroups: [
        {
          name: 'MyGroup',
          objects: [{ name: 'Object1' }, { name: 'Object2' }],
        },
      ],
      layers: [
        {
          name: '',
          visibility: true,
          cameras: [],
          effects: [],
          ambientLightColorR: 127,
          ambientLightColorG: 127,
          ambientLightColorB: 127,
          isLightingLayer: false,
          followBaseLayerCamera: false,
        },
      ],
      instances: [],
      behaviorsSharedData: [],
      stopSoundsOnStartup: false,
      title: '',
      renderer3DWorldScale: 100,
      variables: [],
      usedResources,
      uiSettings: {
        grid: false,
        gridType: 'rectangular',
        gridWidth: 10,
        gridHeight: 10,
        gridDepth: 10,
        gridOffsetX: 0,
        gridOffsetY: 0,
        gridOffsetZ: 0,
        gridColor: 0,
        gridAlpha: 1,
        snap: false,
        windowMask: false,
      },
    };
  };

  /** @type {{layouts?: LayoutData[], resources?: ResourcesData}} */
  const gameSettingsWithThreeScenes = {
    layouts: [
      createSceneData({
        name: 'Scene1',
        usedResources: [
          { name: 'scene1-resource1.png' },
          { name: 'scene1-resource2.png' },
        ],
        objects: [
          {
            name: 'Object1',
            usedResources: [
              { name: 'scene1-object1-resource1.png' },
              { name: 'scene1-object1-resource2.png' },
            ],
          },
          {
            name: 'Object2',
            usedResources: [
              { name: 'scene1-object2-resource1.png' },
              { name: 'scene1-object2-resource2.png' },
            ],
          },
        ],
      }),
      createSceneData({
        name: 'Scene2',
        usedResources: [
          { name: 'scene2-resource1.png' },
          { name: 'shared-resource.png' },
        ],
      }),
      createSceneData({
        name: 'Scene3',
        usedResources: [
          { name: 'scene3-resource1.png' },
          { name: 'shared-resource.png' },
        ],
      }),
    ],
    resources: {
      resources: [
        {
          kind: 'fake-resource-kind-for-testing-only',
          name: 'scene1-resource1.png',
          metadata: '',
          file: 'scene1-resource1.png',
          userAdded: true,
        },
        {
          kind: 'fake-resource-kind-for-testing-only',
          name: 'scene1-resource2.png',
          metadata: '',
          file: 'scene1-resource2.png',
          userAdded: true,
        },
        {
          kind: 'fake-resource-kind-for-testing-only',
          name: 'scene1-object1-resource1.png',
          metadata: '',
          file: 'scene1-object1-resource1.png',
          userAdded: true,
        },
        {
          kind: 'fake-resource-kind-for-testing-only',
          name: 'scene1-object1-resource2.png',
          metadata: '',
          file: 'scene1-object1-resource2.png',
          userAdded: true,
        },
        {
          kind: 'fake-resource-kind-for-testing-only',
          name: 'scene1-object2-resource1.png',
          metadata: '',
          file: 'scene1-object2-resource1.png',
          userAdded: true,
        },
        {
          kind: 'fake-resource-kind-for-testing-only',
          name: 'scene1-object2-resource2.png',
          metadata: '',
          file: 'scene1-object2-resource2.png',
          userAdded: true,
        },
        {
          kind: 'fake-resource-kind-for-testing-only',
          name: 'scene2-resource1.png',
          metadata: '',
          file: 'scene2-resource1.png',
          userAdded: true,
        },
        {
          kind: 'fake-resource-kind-for-testing-only',
          name: 'scene3-resource1.png',
          metadata: '',
          file: 'scene3-resource1.png',
          userAdded: true,
        },
        {
          kind: 'fake-resource-kind-for-testing-only',
          name: 'shared-resource.png',
          metadata: '',
          file: 'shared-resource.png',
          userAdded: true,
        },
      ],
    },
  };

  it('percent-encodes special characters of local files in URLs', () => {
    const runtimeGame = gdjs.getPixiRuntimeGame(gameSettingsWithThreeScenes);
    const resourceLoader = runtimeGame.getResourceLoader();

    expect(resourceLoader.getFullUrl('Track #3.wav')).to.be('Track %233.wav');
    expect(resourceLoader.getFullUrl('100%.png')).to.be('100%25.png');
    expect(resourceLoader.getFullUrl('what?.png')).to.be('what%3F.png');
    expect(resourceLoader.getFullUrl('/Users/me/Sounds #1/a.wav')).to.be(
      '/Users/me/Sounds %231/a.wav'
    );
    expect(resourceLoader.getFullUrl('Green Button.png')).to.be(
      'Green Button.png'
    );
    expect(
      resourceLoader.getFullUrl('https://example.com/a%23b.png?token=1')
    ).to.be('https://example.com/a%23b.png?token=1');
    expect(resourceLoader.getFullUrl('data:image/png;base64,#%?')).to.be(
      'data:image/png;base64,#%?'
    );
  });

  it('should load first scene resources, then others in background', async () => {
    const mockedResourceManager = new gdjs.MockedResourceManager();
    const runtimeGame = gdjs.getPixiRuntimeGame(gameSettingsWithThreeScenes);
    const resourceLoader = runtimeGame.getResourceLoader();
    resourceLoader.injectMockResourceManagerForTesting(
      'fake-resource-kind-for-testing-only',
      mockedResourceManager
    );

    // Initially, no scene assets should be loaded
    expect(resourceLoader.areSceneAssetsLoaded('Scene1')).to.be(false);
    expect(resourceLoader.areSceneAssetsLoaded('Scene2')).to.be(false);
    expect(resourceLoader.areSceneAssetsLoaded('Scene3')).to.be(false);
    expect(resourceLoader.areSceneAssetsReady('Scene1')).to.be(false);
    expect(resourceLoader.areSceneAssetsReady('Scene2')).to.be(false);
    expect(resourceLoader.areSceneAssetsReady('Scene3')).to.be(false);

    // Start loading first scene and background loading
    runtimeGame.loadFirstAssetsAndStartBackgroundLoading('Scene1');

    // Scene1 resources should be pending download
    expect(
      mockedResourceManager.isResourceDownloadPending('scene1-resource1.png')
    ).to.be(true);
    expect(
      mockedResourceManager.isResourceDownloadPending('scene1-resource2.png')
    ).to.be(true);
    expect(resourceLoader.areSceneAssetsReady('Scene1')).to.be(false);

    // Mark Scene1 resources as loaded
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource1.png');
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource2.png');
    await delay(10);

    // Scene1 should now be ready
    expect(resourceLoader.areSceneAssetsLoaded('Scene1')).to.be(true);
    expect(resourceLoader.areSceneAssetsReady('Scene1')).to.be(true);

    // Background loading should have started for Scene2
    await delay(20); // Wait for background loading to start
    expect(
      mockedResourceManager.isResourceDownloadPending('scene2-resource1.png')
    ).to.be(true);
    expect(
      mockedResourceManager.isResourceDownloadPending('shared-resource.png')
    ).to.be(true);

    // Mark Scene2 resources as loaded
    mockedResourceManager.markPendingResourcesAsLoaded('scene2-resource1.png');
    mockedResourceManager.markPendingResourcesAsLoaded('shared-resource.png');
    await delay(10);

    // Scene2 should now be loaded
    expect(resourceLoader.areSceneAssetsLoaded('Scene2')).to.be(true);
    expect(resourceLoader.areSceneAssetsReady('Scene2')).to.be(false);

    // Scene 2 resources can be processed so the scene is fully ready:
    resourceLoader.loadAndProcessSceneResources('Scene2');
    await delay(10);

    expect(resourceLoader.areSceneAssetsLoaded('Scene2')).to.be(true);
    expect(resourceLoader.areSceneAssetsReady('Scene2')).to.be(true);

    // Scene 3 resources are not loaded nor processed yet:
    expect(resourceLoader.areSceneAssetsLoaded('Scene3')).to.be(false);
    expect(resourceLoader.areSceneAssetsReady('Scene3')).to.be(false);

    // Background loading should have started for Scene3
    await delay(20); // Wait for background loading to start
    expect(
      mockedResourceManager.isResourceDownloadPending('scene3-resource1.png')
    ).to.be(true);
    expect(
      mockedResourceManager.isResourceDownloadPending('shared-resource.png')
      // shared-resource.png should already be loaded, so not pending:
    ).to.be(false);

    // Mark Scene3 resources as loaded
    mockedResourceManager.markPendingResourcesAsLoaded('scene3-resource1.png');
    await delay(10);

    // Scene3 should now be loaded
    expect(resourceLoader.areSceneAssetsLoaded('Scene3')).to.be(true);
    expect(resourceLoader.areSceneAssetsReady('Scene3')).to.be(false);

    // Scene3 resources can be processed so the scene is fully ready:
    resourceLoader.loadAndProcessSceneResources('Scene3');
    await delay(10);

    expect(resourceLoader.areSceneAssetsLoaded('Scene3')).to.be(true);
    expect(resourceLoader.areSceneAssetsReady('Scene3')).to.be(true);
  });

  it('should unload only resources unique to the unloaded scene', async () => {
    const mockedResourceManager = new gdjs.MockedResourceManager();
    const runtimeGame = gdjs.getPixiRuntimeGame(gameSettingsWithThreeScenes);
    const resourceLoader = runtimeGame.getResourceLoader();
    resourceLoader.injectMockResourceManagerForTesting(
      'fake-resource-kind-for-testing-only',
      mockedResourceManager
    );

    // Load all resources for all scenes
    resourceLoader.loadGlobalAndFirstSceneResources('Scene1', () => {});
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource1.png');
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource2.png');

    resourceLoader.loadAndProcessSceneResources('Scene2');
    mockedResourceManager.markPendingResourcesAsLoaded('scene2-resource1.png');
    mockedResourceManager.markPendingResourcesAsLoaded('shared-resource.png');
    await delay(10);

    resourceLoader.loadAndProcessSceneResources('Scene3');
    mockedResourceManager.markPendingResourcesAsLoaded('scene3-resource1.png');
    await delay(10);

    // Verify all resources are loaded
    expect(resourceLoader.areSceneAssetsReady('Scene1')).to.be(true);
    expect(resourceLoader.areSceneAssetsReady('Scene2')).to.be(true);
    expect(resourceLoader.areSceneAssetsReady('Scene3')).to.be(true);

    // Verify no resources are disposed initially
    expect(
      mockedResourceManager.isResourceDisposed('scene1-resource1.png')
    ).to.be(false);
    expect(
      mockedResourceManager.isResourceDisposed('scene1-resource2.png')
    ).to.be(false);
    expect(
      mockedResourceManager.isResourceDisposed('scene2-resource1.png')
    ).to.be(false);
    expect(
      mockedResourceManager.isResourceDisposed('scene3-resource1.png')
    ).to.be(false);
    expect(
      mockedResourceManager.isResourceDisposed('shared-resource.png')
    ).to.be(false);

    // Simulate Scene2 and Scene3 being loaded/active by marking Scene1 as unloaded
    // while Scene2 will be the new scene
    resourceLoader.unloadSceneResources({
      unloadedSceneName: 'Scene1',
      newSceneName: 'Scene2',
    });

    // Only Scene1-specific resources should be disposed
    // shared-resource.png should NOT be disposed because it's used in Scene2 and Scene3
    expect(
      mockedResourceManager.isResourceDisposed('scene1-resource1.png')
    ).to.be(true);
    expect(
      mockedResourceManager.isResourceDisposed('scene1-resource2.png')
    ).to.be(true);
    expect(
      mockedResourceManager.isResourceDisposed('scene2-resource1.png')
    ).to.be(false);
    expect(
      mockedResourceManager.isResourceDisposed('scene3-resource1.png')
    ).to.be(false);
    expect(
      mockedResourceManager.isResourceDisposed('shared-resource.png')
    ).to.be(false);

    // Scene1 should be marked as not loaded
    expect(resourceLoader.areSceneAssetsLoaded('Scene1')).to.be(false);
    expect(resourceLoader.areSceneAssetsReady('Scene1')).to.be(false);

    // Other scenes should still be loaded
    expect(resourceLoader.areSceneAssetsLoaded('Scene2')).to.be(true);
    expect(resourceLoader.areSceneAssetsReady('Scene2')).to.be(true);
    expect(resourceLoader.areSceneAssetsLoaded('Scene3')).to.be(true);
    expect(resourceLoader.areSceneAssetsReady('Scene3')).to.be(true);
  });

  it('should unload shared resources only when no other scene uses them', async () => {
    const mockedResourceManager = new gdjs.MockedResourceManager();
    const runtimeGame = gdjs.getPixiRuntimeGame(gameSettingsWithThreeScenes);
    const resourceLoader = runtimeGame.getResourceLoader();
    resourceLoader.injectMockResourceManagerForTesting(
      'fake-resource-kind-for-testing-only',
      mockedResourceManager
    );

    // Load all resources for all scenes
    resourceLoader.loadAllResources(() => {});
    await delay(10);

    // First, unload Scene2 (which shares resources with Scene3)
    resourceLoader.unloadSceneResources({
      unloadedSceneName: 'Scene2',
      newSceneName: 'Scene3',
    });

    // Only Scene2-specific resources should be disposed
    // shared-resource.png should NOT be disposed because it's still used in Scene3
    expect(
      mockedResourceManager.isResourceDisposed('scene2-resource1.png')
    ).to.be(true);
    expect(
      mockedResourceManager.isResourceDisposed('shared-resource.png')
    ).to.be(false);

    // Now unload Scene3 (which also uses shared-resource.png)
    resourceLoader.unloadSceneResources({
      unloadedSceneName: 'Scene3',
      newSceneName: 'Scene1',
    });

    // Now shared-resource.png should be disposed because no loaded scene uses it
    expect(
      mockedResourceManager.isResourceDisposed('scene3-resource1.png')
    ).to.be(true);
    expect(
      mockedResourceManager.isResourceDisposed('shared-resource.png')
    ).to.be(true);

    // Scene1 resources should still be loaded
    expect(
      mockedResourceManager.isResourceDisposed('scene1-resource1.png')
    ).to.be(false);
    expect(
      mockedResourceManager.isResourceDisposed('scene1-resource2.png')
    ).to.be(false);
  });

  it('should handle background scene loading progress correctly', async () => {
    const mockedResourceManager = new gdjs.MockedResourceManager();
    const runtimeGame = gdjs.getPixiRuntimeGame(gameSettingsWithThreeScenes);
    const resourceLoader = runtimeGame.getResourceLoader();
    resourceLoader.injectMockResourceManagerForTesting(
      'fake-resource-kind-for-testing-only',
      mockedResourceManager
    );

    // Initially progress should be 0
    expect(resourceLoader.getSceneLoadingProgress('Scene1')).to.be(0);
    expect(resourceLoader.getSceneLoadingProgress('Scene2')).to.be(0);

    // Start loading first scene
    runtimeGame.loadFirstAssetsAndStartBackgroundLoading('Scene1');
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource1.png');
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource2.png');
    await delay(10);

    // Progress should still be 0 until resources start loading
    expect(resourceLoader.getSceneLoadingProgress('Scene2')).to.be(0);

    // Mark first resource as loaded
    mockedResourceManager.markPendingResourcesAsLoaded('scene2-resource1.png');
    await delay(10);

    // Progress should be partial (1 out of 2 resources)
    console.log(resourceLoader.getSceneLoadingProgress('Scene2'));
    expect(resourceLoader.getSceneLoadingProgress('Scene2')).to.be(0.5);

    // Mark second resource as loaded
    mockedResourceManager.markPendingResourcesAsLoaded('shared-resource.png');
    await delay(10);

    // Progress should be complete (1.0)
    expect(resourceLoader.getSceneLoadingProgress('Scene2')).to.be(1);
  });

  /**
   * @param {gdjs.RuntimeGame} runtimeGame
   * @param {gdjs.MockedResourceManager} mockedResourceManager
   */
  const loadObject1AndCheck = async (runtimeGame, mockedResourceManager) => {
    runtimeGame.loadObjectOrGroupAssets('Object1', 'Scene1');

    // Object1 resources should be pending download
    expect(
      mockedResourceManager.isResourceDownloadPending(
        'scene1-object1-resource1.png'
      )
    ).to.be(true);
    expect(
      mockedResourceManager.isResourceDownloadPending(
        'scene1-object1-resource2.png'
      )
    ).to.be(true);
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('Object1', 'Scene1')).to.be(
      false
    );

    // Mark Object1 resources as loaded
    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object1-resource1.png'
    );
    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object1-resource2.png'
    );
    await delay(10);

    // Object1 should now be ready
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('Object1', 'Scene1')).to.be(
      true
    );
  };

  it('can load object resources with an action', async () => {
    const mockedResourceManager = new gdjs.MockedResourceManager();
    const runtimeGame = gdjs.getPixiRuntimeGame(gameSettingsWithThreeScenes);
    const resourceLoader = runtimeGame.getResourceLoader();
    resourceLoader.injectMockResourceManagerForTesting(
      'fake-resource-kind-for-testing-only',
      mockedResourceManager
    );

    // Start loading first scene and background loading
    runtimeGame.loadFirstAssetsAndStartBackgroundLoading('Scene1');
    // Mark Scene1 resources as loaded
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource1.png');
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource2.png');
    await delay(10);

    // Scene1 should now be ready
    expect(runtimeGame.areSceneAssetsLoaded('Scene1')).to.be(true);
    expect(runtimeGame.areSceneAssetsReady('Scene1')).to.be(true);

    runtimeGame._sceneStack.push('Scene1');
    await loadObject1AndCheck(runtimeGame, mockedResourceManager);

    runtimeGame.unloadObjectOrGroupAssets('Object1', 'Scene1');
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('Object1', 'Scene1')).to.be(
      false
    );

    await loadObject1AndCheck(runtimeGame, mockedResourceManager);
  });

  it('can unload a scene with its objects that were manually loaded', async () => {
    const mockedResourceManager = new gdjs.MockedResourceManager();
    const runtimeGame = gdjs.getPixiRuntimeGame(gameSettingsWithThreeScenes);
    const resourceLoader = runtimeGame.getResourceLoader();
    resourceLoader.injectMockResourceManagerForTesting(
      'fake-resource-kind-for-testing-only',
      mockedResourceManager
    );

    // Start loading first scene and background loading
    runtimeGame.loadFirstAssetsAndStartBackgroundLoading('Scene1');
    // Mark Scene1 resources as loaded
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource1.png');
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource2.png');
    await delay(10);

    // Scene1 should now be ready
    expect(runtimeGame.areSceneAssetsLoaded('Scene1')).to.be(true);
    expect(runtimeGame.areSceneAssetsReady('Scene1')).to.be(true);

    runtimeGame._sceneStack.push('Scene1');
    await loadObject1AndCheck(runtimeGame, mockedResourceManager);

    // First, unload Scene2 (which shares resources with Scene3)
    resourceLoader.unloadSceneResources({
      unloadedSceneName: 'Scene1',
      newSceneName: 'Scene2',
    });

    // Scene resources are unloaded.
    expect(
      mockedResourceManager.isResourceDisposed('scene1-resource1.png')
    ).to.be(true);
    expect(
      mockedResourceManager.isResourceDisposed('scene1-resource2.png')
    ).to.be(true);
    expect(runtimeGame.areSceneAssetsLoaded('Scene1')).to.be(false);
    expect(runtimeGame.areSceneAssetsReady('Scene1')).to.be(false);
    // Scene objects are unloaded too.
    expect(
      mockedResourceManager.isResourceDisposed('scene1-object1-resource1.png')
    ).to.be(true);
    expect(
      mockedResourceManager.isResourceDisposed('scene1-object1-resource2.png')
    ).to.be(true);
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('Object1', 'Scene1')).to.be(
      false
    );
  });

  it('can load object group resources with an action', async () => {
    const mockedResourceManager = new gdjs.MockedResourceManager();
    const runtimeGame = gdjs.getPixiRuntimeGame(gameSettingsWithThreeScenes);
    const resourceLoader = runtimeGame.getResourceLoader();
    resourceLoader.injectMockResourceManagerForTesting(
      'fake-resource-kind-for-testing-only',
      mockedResourceManager
    );

    // Start loading first scene and background loading
    runtimeGame.loadFirstAssetsAndStartBackgroundLoading('Scene1');
    // Mark Scene1 resources as loaded
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource1.png');
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource2.png');
    await delay(10);

    // Scene1 should now be ready
    expect(runtimeGame.areSceneAssetsLoaded('Scene1')).to.be(true);
    expect(runtimeGame.areSceneAssetsReady('Scene1')).to.be(true);

    runtimeGame._sceneStack.push('Scene1');
    runtimeGame.loadObjectOrGroupAssets('MyGroup');

    // Object1 resources should be pending download
    expect(
      mockedResourceManager.isResourceDownloadPending(
        'scene1-object1-resource1.png'
      )
    ).to.be(true);
    expect(
      mockedResourceManager.isResourceDownloadPending(
        'scene1-object1-resource2.png'
      )
    ).to.be(true);
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('Object1', 'Scene1')).to.be(
      false
    );
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('MyGroup', 'Scene1')).to.be(
      false
    );

    // Mark Object1 resources as loaded
    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object1-resource1.png'
    );
    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object1-resource2.png'
    );
    await delay(10);

    // Object1 should now be ready
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('Object1', 'Scene1')).to.be(
      true
    );
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('MyGroup', 'Scene1')).to.be(
      false
    );

    // Object2 resources should be pending download
    expect(
      mockedResourceManager.isResourceDownloadPending(
        'scene1-object2-resource1.png'
      )
    ).to.be(true);
    expect(
      mockedResourceManager.isResourceDownloadPending(
        'scene1-object2-resource2.png'
      )
    ).to.be(true);
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('Object2', 'Scene1')).to.be(
      false
    );
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('MyGroup', 'Scene1')).to.be(
      false
    );

    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object2-resource1.png'
    );
    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object2-resource2.png'
    );
    await delay(10);

    // Object1 and Object2 should now be ready
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('Object1', 'Scene1')).to.be(
      true
    );
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('Object2', 'Scene1')).to.be(
      true
    );
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('MyGroup', 'Scene1')).to.be(
      true
    );
  });

  it('resolves all concurrent loadObjectResources calls once resources finish loading', async () => {
    const mockedResourceManager = new gdjs.MockedResourceManager();
    const runtimeGame = gdjs.getPixiRuntimeGame(gameSettingsWithThreeScenes);
    const resourceLoader = runtimeGame.getResourceLoader();
    resourceLoader.injectMockResourceManagerForTesting(
      'fake-resource-kind-for-testing-only',
      mockedResourceManager
    );

    runtimeGame.loadFirstAssetsAndStartBackgroundLoading('Scene1');
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource1.png');
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource2.png');
    await delay(10);
    runtimeGame._sceneStack.push('Scene1');

    const object1Resources = [
      { name: 'scene1-object1-resource1.png' },
      { name: 'scene1-object1-resource2.png' },
    ];

    let isFirstResolved = false;
    let isSecondResolved = false;

    const firstLoadPromise = resourceLoader
      .loadObjectResources('Scene1', 'Object1', object1Resources)
      .then(() => {
        isFirstResolved = true;
      });
    const secondLoadPromise = resourceLoader
      .loadObjectResources('Scene1', 'Object1', object1Resources)
      .then(() => {
        isSecondResolved = true;
      });

    await delay(10);
    expect(isFirstResolved).to.be(false);
    expect(isSecondResolved).to.be(false);
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('Object1', 'Scene1')).to.be(
      false
    );

    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object1-resource1.png'
    );
    await delay(10);
    expect(isFirstResolved).to.be(false);
    expect(isSecondResolved).to.be(false);

    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object1-resource2.png'
    );
    await Promise.all([firstLoadPromise, secondLoadPromise]);

    expect(isFirstResolved).to.be(true);
    expect(isSecondResolved).to.be(true);
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('Object1', 'Scene1')).to.be(
      true
    );

    // Calling again once already ready should resolve immediately.
    let isThirdResolved = false;
    await resourceLoader
      .loadObjectResources('Scene1', 'Object1', object1Resources)
      .then(() => {
        isThirdResolved = true;
      });
    expect(isThirdResolved).to.be(true);
  });

  it('tracks AreObjectAssetsLoading for objects and groups', async () => {
    const mockedResourceManager = new gdjs.MockedResourceManager();
    const runtimeGame = gdjs.getPixiRuntimeGame(gameSettingsWithThreeScenes);
    const resourceLoader = runtimeGame.getResourceLoader();
    resourceLoader.injectMockResourceManagerForTesting(
      'fake-resource-kind-for-testing-only',
      mockedResourceManager
    );

    runtimeGame.loadFirstAssetsAndStartBackgroundLoading('Scene1');
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource1.png');
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource2.png');
    await delay(10);
    const runtimeScene = runtimeGame._sceneStack.push('Scene1');
    if (!runtimeScene) throw new Error('Expected Scene1 to be loaded.');

    expect(
      gdjs.evtTools.runtimeScene.areObjectOrGroupAssetsLoading(
        runtimeScene,
        'Object1',
        ''
      )
    ).to.be(false);
    expect(
      gdjs.evtTools.runtimeScene.areObjectOrGroupAssetsLoading(
        runtimeScene,
        'MyGroup',
        ''
      )
    ).to.be(false);

    runtimeGame.loadObjectOrGroupAssets('MyGroup');

    expect(
      gdjs.evtTools.runtimeScene.areObjectOrGroupAssetsLoading(
        runtimeScene,
        'Object1',
        ''
      )
    ).to.be(true);
    expect(
      gdjs.evtTools.runtimeScene.areObjectOrGroupAssetsLoading(
        runtimeScene,
        'Object2',
        ''
      )
    ).to.be(true);
    expect(
      gdjs.evtTools.runtimeScene.areObjectOrGroupAssetsLoading(
        runtimeScene,
        'MyGroup',
        ''
      )
    ).to.be(true);

    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object1-resource1.png'
    );
    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object1-resource2.png'
    );
    await delay(10);

    expect(
      gdjs.evtTools.runtimeScene.areObjectOrGroupAssetsLoading(
        runtimeScene,
        'Object1',
        ''
      )
    ).to.be(false);
    expect(
      gdjs.evtTools.runtimeScene.areObjectOrGroupAssetsLoading(
        runtimeScene,
        'MyGroup',
        ''
      )
    ).to.be(true);

    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object2-resource1.png'
    );
    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object2-resource2.png'
    );
    await delay(10);

    expect(
      gdjs.evtTools.runtimeScene.areObjectOrGroupAssetsLoading(
        runtimeScene,
        'Object2',
        ''
      )
    ).to.be(false);
    expect(
      gdjs.evtTools.runtimeScene.areObjectOrGroupAssetsLoading(
        runtimeScene,
        'MyGroup',
        ''
      )
    ).to.be(false);

    runtimeGame.unloadObjectOrGroupAssets('MyGroup');
    expect(
      gdjs.evtTools.runtimeScene.areObjectOrGroupAssetsLoading(
        runtimeScene,
        'Object1',
        ''
      )
    ).to.be(false);
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('Object1', 'Scene1')).to.be(
      false
    );
  });

  it('checks AreObjectResourcesLoading and AreObjectResourcesLoaded via object lists and EventsFunctionContext with 0 instances', async () => {
    const mockedResourceManager = new gdjs.MockedResourceManager();
    const runtimeGame = gdjs.getPixiRuntimeGame(gameSettingsWithThreeScenes);
    const resourceLoader = runtimeGame.getResourceLoader();
    resourceLoader.injectMockResourceManagerForTesting(
      'fake-resource-kind-for-testing-only',
      mockedResourceManager
    );

    runtimeGame.loadFirstAssetsAndStartBackgroundLoading('Scene1');
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource1.png');
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource2.png');
    await delay(10);
    const runtimeScene = runtimeGame._sceneStack.push('Scene1');
    if (!runtimeScene) throw new Error('Expected Scene1 to be loaded.');

    // Simulate an extension function parameter 'Parameter' mapped to 'Object1' with 0 living instances.
    const callerObjectsLists = Hashtable.newFrom({ Object1: [] });
    const functionParamObjectsLists = Hashtable.newFrom({ Parameter: [] });
    /** @type {any} */
    const mockEventsFunctionContext = {
      getObjectsLists: (paramName) =>
        paramName === 'Parameter' ? callerObjectsLists : null,
    };

    expect(
      gdjs.evtTools.object.areObjectsAssetsLoading(
        mockEventsFunctionContext,
        functionParamObjectsLists,
        runtimeScene
      )
    ).to.be(false);
    expect(
      gdjs.evtTools.object.areObjectsAssetsLoaded(
        mockEventsFunctionContext,
        functionParamObjectsLists,
        runtimeScene
      )
    ).to.be(false);

    runtimeGame.loadObjectOrGroupAssets('Object1');

    expect(
      gdjs.evtTools.object.areObjectsAssetsLoading(
        mockEventsFunctionContext,
        functionParamObjectsLists,
        runtimeScene
      )
    ).to.be(true);
    expect(
      gdjs.evtTools.object.areObjectsAssetsLoaded(
        mockEventsFunctionContext,
        functionParamObjectsLists,
        runtimeScene
      )
    ).to.be(false);

    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object1-resource1.png'
    );
    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object1-resource2.png'
    );
    await delay(10);

    expect(
      gdjs.evtTools.object.areObjectsAssetsLoading(
        mockEventsFunctionContext,
        functionParamObjectsLists,
        runtimeScene
      )
    ).to.be(false);
    expect(
      gdjs.evtTools.object.areObjectsAssetsLoaded(
        mockEventsFunctionContext,
        functionParamObjectsLists,
        runtimeScene
      )
    ).to.be(true);
  });

  it('loads resources, creates instance, and picks it in LoadAndCreate (async and fast path)', async () => {
    const mockedResourceManager = new gdjs.MockedResourceManager();
    const gameSettings = {
      ...gameSettingsWithThreeScenes,
      layouts: [
        createSceneData({
          name: 'Scene1',
          usedResources: [{ name: 'scene1-resource1.png' }],
          objects: [
            {
              name: 'ManualSprite',
              type: 'Sprite',
              resourcesPreloading: 'manually',
              usedResources: [
                { name: 'scene1-object1-resource1.png' },
                { name: 'scene1-object1-resource2.png' },
              ],
              animations: [],
              updateIfNotVisible: false,
            },
            {
              name: 'SceneSprite',
              type: 'Sprite',
              resourcesPreloading: 'with-scene',
              animations: [],
              updateIfNotVisible: false,
            },
          ],
        }),
      ],
    };

    const runtimeGame = gdjs.getPixiRuntimeGame(gameSettings);
    const resourceLoader = runtimeGame.getResourceLoader();
    resourceLoader.injectMockResourceManagerForTesting(
      'fake-resource-kind-for-testing-only',
      mockedResourceManager
    );

    runtimeGame.loadFirstAssetsAndStartBackgroundLoading('Scene1');
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource1.png');
    await delay(10);
    const runtimeScene = runtimeGame._sceneStack.push('Scene1');
    if (!runtimeScene) throw new Error('Expected Scene1 to be loaded.');

    // 1. Async path: ManualSprite resources are not loaded yet.
    /** @type {Array<gdjs.RuntimeObject>} */
    const manualSpriteList = [];
    const manualObjectsLists = Hashtable.newFrom({
      ManualSprite: manualSpriteList,
    });
    const asyncObjectsList = new gdjs.LongLivedObjectsList();
    /** @type {Array<gdjs.RuntimeObject>} */
    let pickedInCallback = [];

    const asyncTask = gdjs.evtTools.object.loadAndCreateAwaitableObjectOnScene(
      runtimeScene,
      runtimeScene,
      manualObjectsLists,
      150,
      260,
      ''
    );
    runtimeScene.getAsyncTasksManager().addTask(
      asyncTask,
      (_scene, longLivedObjectsList) => {
        pickedInCallback = longLivedObjectsList
          .getObjects('ManualSprite')
          .slice();
      },
      'cb-manual',
      asyncObjectsList
    );

    // Instance must NOT be created while resources are still downloading.
    expect(runtimeScene.getObjects('ManualSprite').length).to.be(0);
    expect(runtimeGame.areObjectOrGroupAssetsLoading('ManualSprite')).to.be(
      true
    );
    runtimeScene.getAsyncTasksManager().processTasks(runtimeScene);
    expect(runtimeScene.getObjects('ManualSprite').length).to.be(0);
    expect(pickedInCallback.length).to.be(0);

    // Finish downloading resources.
    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object1-resource1.png'
    );
    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object1-resource2.png'
    );
    await delay(10);

    // Next frame processes async tasks, creates instance at (150, 260) and picks it.
    runtimeScene.getAsyncTasksManager().processTasks(runtimeScene);
    expect(runtimeScene.getObjects('ManualSprite').length).to.be(1);
    const createdManual = runtimeScene.getObjects('ManualSprite')[0];
    expect(createdManual.getX()).to.be(150);
    expect(createdManual.getY()).to.be(260);
    expect(pickedInCallback.length).to.be(1);
    expect(pickedInCallback[0]).to.be(createdManual);

    // 2. Fast path: ManualSprite is now already loaded -> created synchronously in the same frame!
    /** @type {Array<gdjs.RuntimeObject>} */
    const secondList = [];
    const secondObjectsLists = Hashtable.newFrom({
      ManualSprite: secondList,
    });
    const secondAsyncList = new gdjs.LongLivedObjectsList();
    /** @type {Array<gdjs.RuntimeObject>} */
    let secondPickedInCallback = [];

    const fastTask = gdjs.evtTools.object.loadAndCreateAwaitableObjectOnScene(
      runtimeScene,
      runtimeScene,
      secondObjectsLists,
      300,
      400,
      ''
    );
    // Created synchronously before processTasks even runs!
    expect(runtimeScene.getObjects('ManualSprite').length).to.be(2);
    expect(secondList.length).to.be(1);
    expect(secondList[0].getX()).to.be(300);
    expect(secondList[0].getY()).to.be(400);

    runtimeScene.getAsyncTasksManager().addTask(
      fastTask,
      (_scene, longLivedObjectsList) => {
        secondPickedInCallback = longLivedObjectsList
          .getObjects('ManualSprite')
          .slice();
      },
      'cb-fast',
      secondAsyncList
    );
    runtimeScene.getAsyncTasksManager().processTasks(runtimeScene);
    expect(secondPickedInCallback.length).to.be(1);
    expect(secondPickedInCallback[0]).to.be(secondList[0]);

    // 3. Fast path for 'with-scene' objects (non-awaited): created synchronously.
    /** @type {Array<gdjs.RuntimeObject>} */
    const sceneSpriteList = [];
    gdjs.evtTools.object.loadAndCreateObjectOnScene(
      runtimeScene,
      runtimeScene,
      Hashtable.newFrom({ SceneSprite: sceneSpriteList }),
      50,
      75,
      ''
    );
    expect(runtimeScene.getObjects('SceneSprite').length).to.be(1);
    expect(sceneSpriteList.length).to.be(1);
  });

  it('cancels pending LoadAndCreate without spawning when unloaded during download', async () => {
    const mockedResourceManager = new gdjs.MockedResourceManager();
    const gameSettings = {
      ...gameSettingsWithThreeScenes,
      layouts: [
        createSceneData({
          name: 'Scene1',
          usedResources: [{ name: 'scene1-resource1.png' }],
          objects: [
            {
              name: 'ManualSprite',
              type: 'Sprite',
              resourcesPreloading: 'manually',
              usedResources: [{ name: 'scene1-object1-resource1.png' }],
              animations: [],
              updateIfNotVisible: false,
            },
          ],
        }),
      ],
    };

    const runtimeGame = gdjs.getPixiRuntimeGame(gameSettings);
    const resourceLoader = runtimeGame.getResourceLoader();
    resourceLoader.injectMockResourceManagerForTesting(
      'fake-resource-kind-for-testing-only',
      mockedResourceManager
    );

    runtimeGame.loadFirstAssetsAndStartBackgroundLoading('Scene1');
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource1.png');
    await delay(10);
    const runtimeScene = runtimeGame._sceneStack.push('Scene1');
    if (!runtimeScene) throw new Error('Expected Scene1 to be loaded.');

    gdjs.evtTools.object.loadAndCreateObjectOnScene(
      runtimeScene,
      runtimeScene,
      Hashtable.newFrom({ ManualSprite: [] }),
      100,
      100,
      ''
    );
    expect(runtimeGame.areObjectOrGroupAssetsLoading('ManualSprite')).to.be(
      true
    );

    // User cancels / unloads before download completes.
    runtimeGame.unloadObjectOrGroupAssets('ManualSprite');
    expect(runtimeGame.areObjectOrGroupAssetsLoading('ManualSprite')).to.be(
      false
    );

    // Task resolves without creating a broken instance.
    runtimeScene.getAsyncTasksManager().processTasks(runtimeScene);
    expect(runtimeScene.getObjects('ManualSprite').length).to.be(0);

    // When the underlying network download finishes, its exclusive resources are disposed.
    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object1-resource1.png'
    );
    await delay(10);
    expect(
      mockedResourceManager.isResourceDisposed('scene1-object1-resource1.png')
    ).to.be(true);
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('ManualSprite')).to.be(
      false
    );
    expect(runtimeScene.getObjects('ManualSprite').length).to.be(0);
  });

  it('auto-unloads resources post-events when last instance is deleted and respects shared resources', async () => {
    const mockedResourceManager = new gdjs.MockedResourceManager();
    const gameSettings = {
      layouts: [
        createSceneData({
          name: 'Scene1',
          usedResources: [{ name: 'scene1-resource1.png' }],
          objects: [
            {
              name: 'AutoUnloadSpriteA',
              type: 'Sprite',
              resourcesPreloading: 'manually',
              resourcesUnloading: 'at-last-instance-deletion',
              usedResources: [
                { name: 'scene1-object1-resource1.png' },
                { name: 'shared-resource.png' },
              ],
              animations: [],
              updateIfNotVisible: false,
            },
            {
              name: 'AutoUnloadSpriteB',
              type: 'Sprite',
              resourcesPreloading: 'manually',
              resourcesUnloading: 'at-last-instance-deletion',
              usedResources: [
                { name: 'scene1-object2-resource1.png' },
                { name: 'shared-resource.png' },
              ],
              animations: [],
              updateIfNotVisible: false,
            },
          ],
        }),
      ],
      resources: gameSettingsWithThreeScenes.resources,
    };

    const runtimeGame = gdjs.getPixiRuntimeGame(gameSettings);
    const resourceLoader = runtimeGame.getResourceLoader();
    resourceLoader.injectMockResourceManagerForTesting(
      'fake-resource-kind-for-testing-only',
      mockedResourceManager
    );

    runtimeGame.loadFirstAssetsAndStartBackgroundLoading('Scene1');
    mockedResourceManager.markPendingResourcesAsLoaded('scene1-resource1.png');
    await delay(10);
    const runtimeScene = runtimeGame._sceneStack.push('Scene1');
    if (!runtimeScene) throw new Error('Expected Scene1 to be loaded.');

    // Load both AutoUnloadSpriteA and AutoUnloadSpriteB.
    runtimeGame.loadObjectOrGroupAssets('AutoUnloadSpriteA');
    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object1-resource1.png'
    );
    mockedResourceManager.markPendingResourcesAsLoaded('shared-resource.png');
    await delay(10);

    runtimeGame.loadObjectOrGroupAssets('AutoUnloadSpriteB');
    mockedResourceManager.markPendingResourcesAsLoaded(
      'scene1-object2-resource1.png'
    );
    await delay(10);

    expect(runtimeGame.areObjectOrGroupAssetsLoaded('AutoUnloadSpriteA')).to.be(
      true
    );
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('AutoUnloadSpriteB')).to.be(
      true
    );

    // Create 2 instances of AutoUnloadSpriteA and 1 of AutoUnloadSpriteB.
    const a1 = runtimeScene.createObject('AutoUnloadSpriteA');
    const a2 = runtimeScene.createObject('AutoUnloadSpriteA');
    const b1 = runtimeScene.createObject('AutoUnloadSpriteB');
    if (!a1 || !a2 || !b1) throw new Error('Expected instances to be created.');

    // Deleting 1 of 2 instances of A must NOT unload A.
    a1.deleteFromScene();
    runtimeScene.renderAndStep(16);
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('AutoUnloadSpriteA')).to.be(
      true
    );
    expect(
      mockedResourceManager.isResourceDisposed('scene1-object1-resource1.png')
    ).to.be(false);

    // Deleting the last instance of A AND creating a new instance in the SAME frame must NOT unload A.
    a2.deleteFromScene();
    const a3 = runtimeScene.createObject('AutoUnloadSpriteA');
    if (!a3) throw new Error('Expected a3 to be created.');
    runtimeScene.renderAndStep(16);
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('AutoUnloadSpriteA')).to.be(
      true
    );
    expect(
      mockedResourceManager.isResourceDisposed('scene1-object1-resource1.png')
    ).to.be(false);

    // Deleting the last remaining instance (a3):
    // - NOT unloaded synchronously before post-events;
    // - unloaded after renderAndStep;
    // - _instancesCache is cleared;
    // - shared-resource.png is kept because AutoUnloadSpriteB still uses it!
    a3.deleteFromScene();
    expect(
      mockedResourceManager.isResourceDisposed('scene1-object1-resource1.png')
    ).to.be(false);

    runtimeScene.renderAndStep(16);
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('AutoUnloadSpriteA')).to.be(
      false
    );
    expect(
      mockedResourceManager.isResourceDisposed('scene1-object1-resource1.png')
    ).to.be(true);
    expect(
      mockedResourceManager.isResourceDisposed('shared-resource.png')
    ).to.be(false);
    const cacheA = runtimeScene._instancesCache.get('AutoUnloadSpriteA');
    expect(cacheA ? cacheA.length : 0).to.be(0);

    // Now delete the last instance of AutoUnloadSpriteB -> both exclusive and shared resources unload.
    b1.deleteFromScene();
    runtimeScene.renderAndStep(16);
    expect(runtimeGame.areObjectOrGroupAssetsLoaded('AutoUnloadSpriteB')).to.be(
      false
    );
    expect(
      mockedResourceManager.isResourceDisposed('scene1-object2-resource1.png')
    ).to.be(true);
    expect(
      mockedResourceManager.isResourceDisposed('shared-resource.png')
    ).to.be(true);
  });
});
