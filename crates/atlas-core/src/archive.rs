//! Archive and preview naming rules shared by the scanner and the UI.
//!
//! Kaelovun writes, for every package:
//!
//! ```text
//! Name.7z | Name.rar | Name.zip     the archive
//! Name.avif                         full-size preview   (optional)
//! Name.thumb.avif                   grid thumbnail      (optional)
//! Name.<archive>.kaelovun.json      sidecar manifest    (optional)
//! ```
//!
//! While an archive is still being written it carries the marker
//! `.kaelovun-part` (for example `Name.kaelovun-part.7z`). Those files are
//! unfinished and must never be indexed.

use crate::models::ArchiveFormat;
use std::path::Path;

/// Marker Kaelovun puts in the name of a file that is still being written.
pub const PARTIAL_MARKER: &str = ".kaelovun-part";

/// Image extensions that can be a preview, best first.
pub const PREVIEW_EXTENSIONS: [&str; 5] = ["avif", "webp", "jpg", "jpeg", "png"];

/// The package name and format of an archive file.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ArchiveName {
    /// Name without the archive extension (`logo` for `logo.7z`, `logo.part1.rar`, `logo.tar.gz`).
    pub stem: String,
    pub format: ArchiveFormat,
}

/// Tie-break when the same package exists in several formats: higher wins.
pub fn archive_format_rank(format: ArchiveFormat) -> u8 {
    match format {
        ArchiveFormat::SevenZip => 4,
        ArchiveFormat::Rar => 3,
        ArchiveFormat::Zip => 2,
        ArchiveFormat::Tar => 1,
        _ => 0,
    }
}

fn file_name(path: &Path) -> Option<String> {
    path.file_name().map(|n| n.to_string_lossy().into_owned())
}

/// `name` without `suffix` (ASCII, case-insensitive), or `None`.
fn strip_suffix_ci<'a>(name: &'a str, suffix: &str) -> Option<&'a str> {
    let (n, s) = (name.as_bytes(), suffix.as_bytes());
    if n.len() > s.len() && n[n.len() - s.len()..].eq_ignore_ascii_case(s) {
        // The matched bytes are ASCII, so the cut is always on a char boundary.
        Some(&name[..name.len() - s.len()])
    } else {
        None
    }
}

/// `("logo", 2)` for `logo.part2` (the `.rar` already removed).
fn split_part_suffix(stem: &str) -> Option<(&str, u32)> {
    let idx = stem.to_ascii_lowercase().rfind(".part")?;
    let digits = &stem[idx + 5..];
    if digits.is_empty() || !digits.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    Some((&stem[..idx], digits.parse().ok()?))
}

/// True for a file that is still being written (or its temporary copy).
pub fn is_partial(path: &Path) -> bool {
    file_name(path)
        .map(|n| n.to_ascii_lowercase().contains(PARTIAL_MARKER))
        .unwrap_or(false)
}

fn non_empty(stem: &str, format: ArchiveFormat) -> Option<ArchiveName> {
    if stem.is_empty() {
        None
    } else {
        Some(ArchiveName {
            stem: stem.to_string(),
            format,
        })
    }
}

/// Parse an archive file name.
///
/// Returns `None` for anything that is not the *primary* file of a finished archive:
/// non-archives, files still being written, and every volume of a split archive
/// except the first (`x.part2.rar`, `x.7z.002`, ...).
pub fn parse_archive_name(path: &Path) -> Option<ArchiveName> {
    let name = file_name(path)?;
    if name.starts_with("._") || is_partial(path) {
        return None;
    }

    for suffix in [
        ".tar.gz",
        ".tar.bz2",
        ".tar.xz",
        ".tgz",
        ".tbz2",
        ".txz",
        ".tar",
    ] {
        if let Some(stem) = strip_suffix_ci(&name, suffix) {
            return non_empty(stem, ArchiveFormat::Tar);
        }
    }

    // Numbered volumes: name.7z.001, name.zip.001, name.rar.001
    if let Some(rest) = name.rfind('.').map(|i| (&name[..i], &name[i + 1..])) {
        let (base, num) = rest;
        if num.len() == 3 && num.bytes().all(|b| b.is_ascii_digit()) {
            for (ext, format) in [
                (".7z", ArchiveFormat::SevenZip),
                (".zip", ArchiveFormat::Zip),
                (".rar", ArchiveFormat::Rar),
            ] {
                if let Some(stem) = strip_suffix_ci(base, ext) {
                    return if num == "001" {
                        non_empty(stem, format)
                    } else {
                        None
                    };
                }
            }
            return None;
        }
    }

    if let Some(stem) = strip_suffix_ci(&name, ".7z") {
        return non_empty(stem, ArchiveFormat::SevenZip);
    }
    if let Some(stem) = strip_suffix_ci(&name, ".zip") {
        return non_empty(stem, ArchiveFormat::Zip);
    }
    if let Some(stem) = strip_suffix_ci(&name, ".rar") {
        return match split_part_suffix(stem) {
            Some((base, 1)) => non_empty(base, ArchiveFormat::Rar),
            Some(_) => None,
            None => non_empty(stem, ArchiveFormat::Rar),
        };
    }
    None
}

/// True when `ext` belongs to one of the preview image formats Kaelovun pairs
/// with a package.
pub fn is_preview_extension(ext: &str) -> bool {
    PREVIEW_EXTENSIONS
        .iter()
        .any(|candidate| candidate.eq_ignore_ascii_case(ext))
}

/// `(stem, is_thumbnail, rank)` for a preview image (`Name.avif` -> `("Name", false, 0)`,
/// `Name.thumb.avif` -> `("Name", true, 0)`), or `None` if it isn't one.
pub fn parse_preview_name(path: &Path) -> Option<(String, bool, usize)> {
    let name = file_name(path)?;
    if name.starts_with("._") || is_partial(path) {
        return None;
    }
    let dot = name.rfind('.')?;
    let ext = name[dot + 1..].to_ascii_lowercase();
    let rank = PREVIEW_EXTENSIONS.iter().position(|e| *e == ext)?;
    let stem = &name[..dot];
    match strip_suffix_ci(stem, ".thumb") {
        Some(base) if !base.is_empty() => Some((base.to_string(), true, rank)),
        _ => Some((stem.to_string(), false, rank)),
    }
}

/// True for any file the library cares about as an archive or preview companion.
pub fn is_library_file(path: &Path) -> bool {
    parse_archive_name(path).is_some() || parse_preview_name(path).is_some()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn parse(name: &str) -> Option<(String, ArchiveFormat)> {
        parse_archive_name(&PathBuf::from(name)).map(|n| (n.stem, n.format))
    }

    #[test]
    fn plain_archives() {
        assert_eq!(
            parse("Logo Pack.7z"),
            Some(("Logo Pack".into(), ArchiveFormat::SevenZip))
        );
        assert_eq!(parse("a.RAR"), Some(("a".into(), ArchiveFormat::Rar)));
        assert_eq!(parse("a.b.zip"), Some(("a.b".into(), ArchiveFormat::Zip)));
        assert_eq!(parse("a.tar.gz"), Some(("a".into(), ArchiveFormat::Tar)));
        assert_eq!(parse("a.TGZ"), Some(("a".into(), ArchiveFormat::Tar)));
    }

    #[test]
    fn non_archives_and_empty_stems() {
        assert_eq!(parse("a.psd"), None);
        assert_eq!(parse(".7z"), None);
        assert_eq!(parse("notes"), None);
        assert_eq!(parse("a.gz"), None);
    }

    #[test]
    fn unfinished_files_are_never_archives() {
        assert_eq!(parse("Pack.kaelovun-part.7z"), None);
        assert_eq!(parse("Pack.KAELOVUN-PART.rar"), None);
        assert!(is_partial(Path::new("x/Pack.kaelovun-part.avif")));
        assert!(!is_partial(Path::new("x/Pack.avif")));
    }

    #[test]
    fn only_the_first_volume_counts() {
        assert_eq!(parse("v.part1.rar"), Some(("v".into(), ArchiveFormat::Rar)));
        assert_eq!(
            parse("v.part01.rar"),
            Some(("v".into(), ArchiveFormat::Rar))
        );
        assert_eq!(parse("v.part2.rar"), None);
        assert_eq!(
            parse("v.7z.001"),
            Some(("v".into(), ArchiveFormat::SevenZip))
        );
        assert_eq!(parse("v.7z.002"), None);
    }

    #[test]
    fn preview_names_and_thumbnails() {
        assert_eq!(
            parse_preview_name(Path::new("Pack.avif")),
            Some(("Pack".into(), false, 0))
        );
        assert_eq!(
            parse_preview_name(Path::new("Pack.thumb.AVIF")),
            Some(("Pack".into(), true, 0))
        );
        assert_eq!(
            parse_preview_name(Path::new("Pack.thumb.jpg")),
            Some(("Pack".into(), true, 2))
        );
        assert_eq!(parse_preview_name(Path::new("Pack.thumb")), None);
        assert_eq!(parse_preview_name(Path::new("Pack.psd")), None);
        assert_eq!(
            parse_preview_name(Path::new("Pack.kaelovun-part.avif")),
            None
        );
        assert_eq!(parse_preview_name(Path::new("._Pack.avif")), None);
    }
}
