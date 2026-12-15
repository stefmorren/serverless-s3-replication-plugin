# Replication rules

Each mapping has one nonblank region key and one nonblank bucket name.
A single-direction route needs a source and at least one target. A nonempty
bidirectional list needs two or more distinct bucket names. A source cannot
target itself. These checks run even when Serverless only warns about schema errors.

Sources are grouped by bucket name. The first occurrence supplies the region.
Each bidirectional source targets the other entries in list order. Single-direction
targets append in declaration order. Priorities start at zero per source.
All rules are enabled with an empty prefix and delete marker replication enabled.

Duplicate destinations are preserved for compatibility. In the [hybrid example](../examples/hybrid.yml)
the central bucket targets the western bucket twice, at priorities 0 and 2.
Remove redundant routes before deploying to avoid duplicate rules.

The plugin writes the entire configuration without reading existing rules.
A deployment can replace rules managed elsewhere. Repeated runs send the same
payload for unchanged inputs. Check existing rules before enabling this plugin.
