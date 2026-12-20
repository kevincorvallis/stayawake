// Sparkle owns signature checks, extraction and installation. The timer owns
// scheduling. A lookup can never download an app or ask the Mac to quit.
#import <AppKit/AppKit.h>
#import <Sparkle/Sparkle.h>

@interface StayAwakeUpdater : NSObject <SPUUpdaterDelegate, SPUUserDriver>
@property(nonatomic,strong) SPUUpdater *updater;
@property(nonatomic,copy) NSString *status;
@property(nonatomic,copy) NSString *version;
@property(nonatomic,copy) NSString *build;
@property(nonatomic) BOOL quitAfterDownload;
@property(nonatomic) BOOL cancelled;
@property(nonatomic,copy) void (^cancel)(void);
@end

@implementation StayAwakeUpdater
- (instancetype)init {
    self = [super init];
    if (self) {
        _status = @"idle";
        _version = @"";
        NSBundle *app = NSBundle.mainBundle;
        _updater = [[SPUUpdater alloc] initWithHostBundle:app applicationBundle:app userDriver:self delegate:self];
        NSError *error = nil;
        if (![_updater startUpdater:&error]) {
            NSLog(@"Stay Awake updater failed to start (%ld)", (long)error.code);
            _status = @"unavailable";
        }
    }
    return self;
}

- (void)lookUp {
    if (self.updater.sessionInProgress || [self.status isEqual:@"unavailable"]) return;
    self.cancelled = NO;
    self.status = @"checking";
    self.version = @"";
    self.build = nil;
    [self.updater checkForUpdateInformation];
}

- (void)installOnQuit:(BOOL)quit {
    if (![self.status isEqual:@"available"] || !self.build || self.updater.sessionInProgress) return;
    self.cancelled = NO;
    self.quitAfterDownload = quit;
    self.status = @"installing";
    [self.updater checkForUpdates];
}

- (BOOL)canCancel { return self.cancel != nil; }
- (void)cancelDownload {
    if (!self.cancel) return;
    self.cancelled = YES;
    void (^cancel)(void) = self.cancel;
    self.cancel = nil;
    cancel();
}

- (BOOL)updater:(SPUUpdater *)updater shouldDownloadReleaseNotesForUpdate:(SUAppcastItem *)item {
    return NO;
}
- (void)updater:(SPUUpdater *)updater didFindValidUpdate:(SUAppcastItem *)item {
    if ([self.status isEqual:@"checking"] && !item.informationOnlyUpdate) {
        self.version = item.displayVersionString;
        self.build = item.versionString;
    }
}
- (void)updater:(SPUUpdater *)updater didFinishUpdateCycleForUpdateCheck:(SPUUpdateCheck)check error:(NSError *)error {
    self.cancel = nil;
    if (self.cancelled && [self.status isEqual:@"installing"]) {
        self.status = @"idle";
    } else if ([self.status isEqual:@"checking"]) {
        if (error && error.code != SUNoUpdateError) self.status = @"failed";
        else self.status = self.build ? @"available" : @"current";
    } else if ([self.status isEqual:@"installing"] && error) {
        self.status = @"failed";
    }
}
- (void)showUpdatePermissionRequest:(SPUUpdatePermissionRequest *)request reply:(void (^)(SUUpdatePermissionResponse *))reply {
    reply([[SUUpdatePermissionResponse alloc] initWithAutomaticUpdateChecks:NO sendSystemProfile:NO]);
}
- (void)showUserInitiatedUpdateCheckWithCancellation:(void (^)(void))cancel { self.cancel = cancel; }
- (void)showUpdateFoundWithAppcastItem:(SUAppcastItem *)item state:(SPUUserUpdateState *)state reply:(void (^)(SPUUserUpdateChoice))reply {
    // The feed may have changed since the user chose this version.
    if (!self.cancelled && [self.status isEqual:@"installing"] && !item.informationOnlyUpdate && [self.build isEqual:item.versionString]) {
        reply(SPUUserUpdateChoiceInstall);
    } else {
        self.build = nil;
        self.version = @"";
        self.status = self.cancelled ? @"idle" : @"changed";
        reply(SPUUserUpdateChoiceDismiss);
    }
}
- (void)showUpdateNotFoundWithError:(NSError *)error acknowledgement:(void (^)(void))ack {
    self.status = @"current";
    ack();
}
- (void)showUpdaterError:(NSError *)error acknowledgement:(void (^)(void))ack {
    NSLog(@"Stay Awake update failed (%ld)", (long)error.code);
    self.status = self.cancelled ? @"idle" : @"failed";
    ack();
}
- (void)showDownloadInitiatedWithCancellation:(void (^)(void))cancel { self.cancel = cancel; }
- (void)showDownloadDidStartExtractingUpdate { self.cancel = nil; }
- (void)showReadyToInstallAndRelaunch:(void (^)(SPUUserUpdateChoice))reply {
    self.cancel = nil;
    if (self.cancelled || ![self.status isEqual:@"installing"]) {
        reply(SPUUserUpdateChoiceSkip);
        return;
    }
    if (self.quitAfterDownload) {
        reply(SPUUserUpdateChoiceDismiss);
        [NSApp terminate:nil];
    } else {
        reply(SPUUserUpdateChoiceInstall);
    }
}
- (void)showDownloadDidReceiveExpectedContentLength:(uint64_t)length {}
- (void)showDownloadDidReceiveDataOfLength:(uint64_t)length {}
- (void)showExtractionReceivedProgress:(double)progress {}
- (void)showUpdateReleaseNotesWithDownloadData:(SPUDownloadData *)data {}
- (void)showUpdateReleaseNotesFailedToDownloadWithError:(NSError *)error {}
- (void)showInstallingUpdateWithApplicationTerminated:(BOOL)terminated retryTerminatingApplication:(void (^)(void))retry {}
- (void)showUpdateInstalledAndRelaunched:(BOOL)relaunched acknowledgement:(void (^)(void))ack { ack(); }
- (void)dismissUpdateInstallation { self.cancel = nil; }
@end
