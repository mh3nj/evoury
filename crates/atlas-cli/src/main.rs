use anyhow::Result;
use atlas_core::{detect_duplicates, extract_embedded_fonts, search_assets, EVOURY_VERSION};
use atlas_db::EvouryDb;
use atlas_events::EventBus;
use atlas_mcp::all_tools;
use atlas_plugins::builtin_manifests;
use atlas_plugins::kaelovun::KaelovunPlugin;
use atlas_plugins::lookforge::{analyze_gamut, parse_cube_lut};
use atlas_plugins::rightsguard::build_clearance_matrix;
use atlas_plugins::runner::SidecarRunner;
use atlas_plugins::EvouryPlugin;
use clap::{Parser, Subcommand};
use std::path::PathBuf;

#[derive(Parser)]
#[command(name = "evoury-cli", version = EVOURY_VERSION, about = "Evoury v2.0.0 native Rust CLI")]
struct Cli {
    /// Path to Evoury SQLite database
    #[arg(long, default_value = "evoury.db")]
    db: PathBuf,

    /// Emit machine-readable JSON output
    #[arg(long)]
    json: bool,

    #[command(subcommand)]
    command: Commands,
}

#[derive(Subcommand)]
enum Commands {
    /// Show catalog statistics
    Stats,
    /// Search catalog assets and embedded archive contents
    Search { query: String },
    /// List exact CRC and overlap duplicate groups
    Duplicates,
    /// List embedded fonts across all archived packages
    Fonts,
    /// List all 7 Evoury plugins (including Kaelovun)
    Plugins,
    /// Probe Kaelovun sidecar CLI health
    KaelovunHealth,
    /// List all 18 MCP tool definitions
    McpTools,
    /// Build a RightsGuard clearance matrix
    Rights {
        #[arg(long, default_value = "Full Vault")]
        scope: String,
        #[arg(long, default_value = "Studio Lead")]
        signer: String,
    },
    /// Validate a 3D .cube LUT file and analyze hex swatches
    Lookforge {
        cube_path: PathBuf,
        #[arg(long)]
        hex: Vec<String>,
    },
}

#[tokio::main]
async fn main() -> Result<()> {
    let cli = Cli::parse();
    let db = EvouryDb::open(&cli.db)?;

    match cli.command {
        Commands::Stats => {
            let s = db.stats()?;
            if cli.json {
                println!("{}", serde_json::to_string_pretty(&s)?);
            } else {
                println!("Evoury v{EVOURY_VERSION} | Active: {} | Verified: {} | Fonts: {} | Stacks: {}", s.active_assets, s.verified_count, s.embedded_font_count, s.stack_count);
            }
        }
        Commands::Search { query } => {
            let all = db.list_assets(false)?;
            let hits: Vec<_> = search_assets(&all, &query, false).into_iter().cloned().collect();
            if cli.json {
                println!("{}", serde_json::to_string_pretty(&hits)?);
            } else {
                for a in hits {
                    println!("{}  (.{})  {}", a.name, a.archive_format.as_str(), a.folder);
                }
            }
        }
        Commands::Duplicates => {
            let all = db.list_assets(false)?;
            let dups = detect_duplicates(&all);
            println!("{}", serde_json::to_string_pretty(&dups)?);
        }
        Commands::Fonts => {
            let all = db.list_assets(false)?;
            let fonts = extract_embedded_fonts(&all);
            println!("{}", serde_json::to_string_pretty(&fonts)?);
        }
        Commands::Plugins => {
            let list = builtin_manifests();
            if cli.json {
                println!("{}", serde_json::to_string_pretty(&list)?);
            } else {
                for p in list {
                    println!("{} v{} [{:?}] sidecar_default={}", p.name, p.version, p.kind, p.writes_sidecar_default);
                }
            }
        }
        Commands::KaelovunHealth => {
            let plugin = KaelovunPlugin::new(SidecarRunner::new(), EventBus::default());
            let checks = plugin.health().await?;
            println!("{}", serde_json::to_string_pretty(&checks)?);
        }
        Commands::McpTools => {
            println!("{}", serde_json::to_string_pretty(&all_tools())?);
        }
        Commands::Rights { scope, signer } => {
            let all = db.list_assets(false)?;
            let matrix = build_clearance_matrix(&all, &scope, &signer);
            println!("{}", serde_json::to_string_pretty(&matrix)?);
        }
        Commands::Lookforge { cube_path, hex } => {
            let raw = std::fs::read_to_string(&cube_path)?;
            let lut = parse_cube_lut(&raw).ok_or_else(|| anyhow::anyhow!("Invalid .cube LUT file"))?;
            let gamut: Vec<_> = hex.iter().map(|h| analyze_gamut(h)).collect();
            println!(
                "{}",
                serde_json::to_string_pretty(&serde_json::json!({
                    "title": lut.title,
                    "size": lut.size,
                    "gamut": gamut,
                }))?
            );
        }
    }
    Ok(())
}
