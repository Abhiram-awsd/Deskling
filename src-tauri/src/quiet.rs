//! When should a desk pet be quiet? Two yes/no questions, asked every few seconds:
//! is a full-screen app in front, and is the microphone in use (you are probably on a call)?
//! Nothing about which app it is gets read, stored or sent anywhere.

pub const FULL_SCREEN: u8 = 1;
pub const ON_CALL: u8 = 2;

#[cfg(target_os = "windows")]
mod os {
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};

    #[link(name = "shell32")]
    extern "system" {
        fn SHQueryUserNotificationState(state: *mut i32) -> i32;
    }

    #[derive(Default)]
    pub struct Probe;
    impl Probe {
        /// Windows' own "is now a bad time?" answer: 2 full-screen app, 3 full-screen game, 4 presenting.
        pub fn full_screen(&mut self, _app: &tauri::AppHandle) -> bool {
            let mut state = 0;
            unsafe { SHQueryUserNotificationState(&mut state) == 0 && (2..=4).contains(&state) }
        }

        /// Windows notes when each app stopped using the microphone; zero means it still is.
        pub fn on_call(&mut self) -> bool {
            const MIC: &str = r"Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\microphone";
            let Ok(root) = RegKey::predef(HKEY_CURRENT_USER).open_subkey(MIC) else {
                return false;
            };
            let live = |key: &RegKey| {
                key.enum_keys().flatten().any(|name| {
                    key.open_subkey(&name)
                        .and_then(|app| app.get_value::<u64, _>("LastUsedTimeStop"))
                        .map(|stopped| stopped == 0)
                        .unwrap_or(false)
                })
            };
            live(&root) || root.open_subkey("NonPackaged").map(|k| live(&k)).unwrap_or(false)
        }
    }
}

#[cfg(target_os = "macos")]
mod os {
    use objc2::{class, msg_send, runtime::AnyObject};
    use std::{
        ffi::c_void,
        sync::atomic::{AtomicBool, Ordering},
    };

    static FULL: AtomicBool = AtomicBool::new(false);

    #[repr(C)]
    struct Address {
        selector: u32,
        scope: u32,
        element: u32,
    }
    #[link(name = "CoreAudio", kind = "framework")]
    extern "C" {
        fn AudioObjectGetPropertyData(
            object: u32,
            address: *const Address,
            qualifier_size: u32,
            qualifier: *const c_void,
            size: *mut u32,
            data: *mut c_void,
        ) -> i32;
    }
    fn read(object: u32, selector: &[u8; 4]) -> Option<u32> {
        let address = Address {
            selector: u32::from_be_bytes(*selector),
            scope: u32::from_be_bytes(*b"glob"),
            element: 0,
        };
        let (mut value, mut size) = (0u32, 4u32);
        let status = unsafe {
            AudioObjectGetPropertyData(
                object,
                &address,
                0,
                std::ptr::null(),
                &mut size,
                &mut value as *mut u32 as *mut c_void,
            )
        };
        (status == 0).then_some(value)
    }

    #[derive(Default)]
    pub struct Probe;
    impl Probe {
        /// AppKit must be asked on the main thread, so this returns the answer from the previous check.
        pub fn full_screen(&mut self, app: &tauri::AppHandle) -> bool {
            let _ = app.run_on_main_thread(|| {
                let options: usize = unsafe {
                    let ns_app: *mut AnyObject = msg_send![class!(NSApplication), sharedApplication];
                    msg_send![ns_app, currentSystemPresentationOptions]
                };
                FULL.store(options & (1 << 10) != 0, Ordering::Relaxed); // NSApplicationPresentationFullScreen
            });
            FULL.load(Ordering::Relaxed)
        }

        /// Is any app using the default input device? (Needs no microphone permission.)
        pub fn on_call(&mut self) -> bool {
            read(1, b"dIn ")
                .filter(|&device| device != 0)
                .and_then(|device| read(device, b"gone"))
                .is_some_and(|running| running != 0)
        }
    }
}

#[cfg(target_os = "linux")]
mod os {
    use x11rb::{
        connection::Connection,
        protocol::xproto::{AtomEnum, ConnectionExt},
        rust_connection::RustConnection,
    };

    struct X {
        conn: RustConnection,
        root: u32,
        active: u32,
        state: u32,
        full: u32,
    }
    impl X {
        fn open() -> Option<Self> {
            let (conn, screen) = x11rb::connect(None).ok()?;
            let root = conn.setup().roots.get(screen)?.root;
            let atom = |name: &[u8]| Some(conn.intern_atom(false, name).ok()?.reply().ok()?.atom);
            let (active, state, full) = (
                atom(b"_NET_ACTIVE_WINDOW")?,
                atom(b"_NET_WM_STATE")?,
                atom(b"_NET_WM_STATE_FULLSCREEN")?,
            );
            Some(Self { conn, root, active, state, full })
        }
        fn values(&self, window: u32, property: u32, kind: AtomEnum) -> Option<Vec<u32>> {
            let reply = self
                .conn
                .get_property(false, window, property, kind, 0, 32)
                .ok()?
                .reply()
                .ok()?;
            let values = reply.value32()?.collect();
            Some(values)
        }
        fn full_screen(&self) -> Option<bool> {
            let window = *self.values(self.root, self.active, AtomEnum::WINDOW)?.first()?;
            Some(self.values(window, self.state, AtomEnum::ATOM)?.contains(&self.full))
        }
    }

    /// X11 only: Wayland does not let one app ask about another.
    #[derive(Default)]
    pub struct Probe {
        x: Option<X>,
        tried: bool,
    }
    impl Probe {
        pub fn full_screen(&mut self, _app: &tauri::AppHandle) -> bool {
            if !self.tried {
                self.tried = true;
                self.x = X::open();
            }
            self.x.as_ref().and_then(X::full_screen).unwrap_or(false)
        }
        pub fn on_call(&mut self) -> bool {
            false
        }
    }
}

#[derive(Default)]
pub struct Quiet(os::Probe);
impl Quiet {
    pub fn flags(&mut self, app: &tauri::AppHandle) -> u8 {
        let full = if self.0.full_screen(app) { FULL_SCREEN } else { 0 };
        let call = if self.0.on_call() { ON_CALL } else { 0 };
        full | call
    }
}
