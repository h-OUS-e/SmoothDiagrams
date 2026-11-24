/* How the director chose to show Diagrams in the viewer, with the view kept in this browser per Project. */

import { read_stored_text, write_stored_text } from '#lib/state/browser_storage.ts';
import type { SliderPlacement } from './diagram_parameters.ts';

export const diagram_views = ['parametric', 'static'] as const;

// Parametric View shows the Driving Parameter sliders with the diagram; Static View shows it alone.
export type DiagramView = (typeof diagram_views)[number];

// Prefix of the storage keys of the view each Project is shown in.
const storage_prefix = 'diagram-view:';

export class ViewerChoices {
	#storage_key: string;
	#view: DiagramView = $state('parametric');

	// Placement the director switched to for the shown Node, or null to follow the source.
	slider_placement: SliderPlacement | null = $state(null);

	constructor(project_id: string) {
		this.#storage_key = storage_prefix + project_id;
		const stored_view = read_stored_text(this.#storage_key);
		if (diagram_views.includes(stored_view as DiagramView)) this.#view = stored_view as DiagramView;
	}

	get view(): DiagramView {
		return this.#view;
	}

	// Change the view and store it for the next visit to this Project.
	set view(view: DiagramView) {
		this.#view = view;
		write_stored_text(this.#storage_key, view);
	}
}
