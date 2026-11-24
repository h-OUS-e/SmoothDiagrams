<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ModelOption } from '#lib/api/api_types.ts';
	import PanelSection from '#lib/components/ui/PanelSection.svelte';
	import Tabs from '#lib/components/ui/Tabs.svelte';
	import UndoButtons from '#lib/components/ui/UndoButtons.svelte';
	import type {
		DiagramParameter,
		ParameterGroup,
		ParameterValue,
		ParameterValues
	} from '#lib/features/diagram_viewer/diagram_parameters.ts';
	import InterfaceEditor from '#lib/features/interface/InterfaceEditor.svelte';
	import type { ProjectInterface } from '#lib/features/interface/project_interface.svelte.ts';
	import PromptingControls from '#lib/features/interface/PromptingControls.svelte';
	import ParameterControl from './ParameterControl.svelte';

	type Props = {
		parameters: DiagramParameter[];
		// Names of the Driving Parameters, which the Driving tab shows instead of the Parameters tab.
		driving_parameter_names: string[];
		parameter_values: ParameterValues;
		on_parameter_change: (name: string, value: ParameterValue) => void;
		// Called once the director settles on a value, which makes the change one step of undo.
		on_parameter_change_ended: () => void;
		can_undo_parameters: boolean;
		can_redo_parameters: boolean;
		on_undo_parameters: () => void;
		on_redo_parameters: () => void;
		project_interface: ProjectInterface;
		model_options: ModelOption[];
		// Whether a generation is running, during which its settings cannot change.
		is_generating: boolean;
		// What the Driving tab shows, which belongs to the sweeps and not to the controls.
		driving_tab: Snippet;
		// What the Export tab shows, which belongs to the diagram on screen and not to the controls.
		export_tab: Snippet;
	};

	type TabId = 'parameters' | 'driving' | 'effects' | 'interface' | 'export';
	type ParameterTabId = 'parameters' | 'effects';

	let {
		parameters,
		driving_parameter_names,
		parameter_values,
		on_parameter_change,
		on_parameter_change_ended,
		can_undo_parameters,
		can_redo_parameters,
		on_undo_parameters,
		on_redo_parameters,
		project_interface,
		model_options,
		is_generating,
		driving_tab,
		export_tab
	}: Props = $props();

	const tabs = [
		{ id: 'parameters', label: 'Parameters' },
		{ id: 'driving', label: 'Driving' },
		{ id: 'effects', label: 'Effects' },
		{ id: 'interface', label: 'Interface' },
		{ id: 'export', label: 'Export' }
	] as const;

	// Groups shown under each parameter tab, with the heading each group gets.
	const tab_groups: Record<ParameterTabId, { group: ParameterGroup; heading: string }[]> = {
		parameters: [
			{ group: 'general', heading: 'Structure' },
			{ group: 'copy', heading: 'Copy' }
		],
		effects: [
			{ group: 'styling', heading: 'Styling' },
			{ group: 'animation', heading: 'Animation' }
		]
	};

	let selected_tab = $state<TabId>('parameters');

	// Whether the selected tab changes parameter values, which undo and redo take back.
	let is_parameter_tab = $derived(
		selected_tab === 'parameters' || selected_tab === 'driving' || selected_tab === 'effects'
	);

	let sections = $derived(
		selected_tab === 'parameters' || selected_tab === 'effects'
			? tab_groups[selected_tab]
					.map(({ group, heading }) => ({
						heading,
						parameters: parameters.filter(
							(parameter) =>
								parameter.group === group && !driving_parameter_names.includes(parameter.name)
						)
					}))
					.filter((section) => section.parameters.length > 0)
			: []
	);
</script>

<!-- Dark, so the controls stand apart from the desk the diagram is judged on. -->
<aside class="controls_panel" data-theme="dark" aria-label="Controls">
	<PromptingControls {project_interface} {model_options} {is_generating} />

	<Tabs
		{tabs}
		selected={selected_tab}
		label="Control groups"
		on_select={(id: TabId) => (selected_tab = id)}
	/>

	<div class="sections" role="tabpanel">
		<!-- Offer undo and redo of parameter changes, which every parameter tab shares -->
		{#if is_parameter_tab && parameters.length > 0}
			<div class="parameter_actions">
				<UndoButtons
					subject="parameter change"
					can_undo={can_undo_parameters}
					can_redo={can_redo_parameters}
					on_undo={on_undo_parameters}
					on_redo={on_redo_parameters}
				/>
			</div>
		{/if}

		{#if selected_tab === 'interface'}
			<InterfaceEditor {project_interface} {is_generating} />
		{:else if selected_tab === 'export'}
			{@render export_tab()}
		{:else if selected_tab === 'driving'}
			<!-- Show the sweep sliders, which draw their play buttons in the panel's color -->
			{#if driving_parameter_names.length > 0}
				<div class="driving_sliders">
					{@render driving_tab()}
				</div>
			{:else}
				<p class="empty">
					{#if parameters.length === 0}
						The diagram's Driving Parameters appear here once it is drawn.
					{:else}
						This diagram declares no Driving Parameters.
					{/if}
				</p>
			{/if}
		{:else}
			<!-- Show the selected tab's parameters, grouped the way the diagram declared them -->
			{#each sections as section (section.heading)}
				<PanelSection heading={section.heading}>
					{#each section.parameters as parameter (parameter.name)}
						<ParameterControl
							{parameter}
							value={parameter_values[parameter.name]}
							on_change={(value: ParameterValue) => on_parameter_change(parameter.name, value)}
							on_change_ended={on_parameter_change_ended}
						/>
					{/each}
				</PanelSection>
			{:else}
				<p class="empty">
					{#if parameters.length === 0}
						The diagram's exposed parameters appear here once it is drawn.
					{:else if selected_tab === 'effects'}
						This diagram exposes no styling or animation parameters.
					{:else}
						This diagram exposes no structure or copy parameters.
					{/if}
				</p>
			{/each}
		{/if}
	</div>
</aside>

<style>
	.controls_panel {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		min-height: 0;
		padding: 1rem;
		overflow-y: auto;
		background: var(--color-panel);
	}

	.sections {
		display: grid;
		align-content: start;
		gap: 1.5rem;
	}

	.parameter_actions {
		display: flex;
		justify-content: flex-end;
	}

	.driving_sliders {
		--playback-icon-color: var(--color-panel);
	}

	.empty {
		margin: 0;
		color: var(--color-graphite);
	}
</style>
