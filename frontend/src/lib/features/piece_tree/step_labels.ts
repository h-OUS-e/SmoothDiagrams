/* Names of the nodes and steps of a piece: a letter per node in the order the nodes were made, a number per kept step. */

// Return the letter of the node at an index, continuing with AA, AB, and so on after Z.
export function node_letter(index: number): string {
	let letter = '';
	let remaining = index + 1;
	while (remaining > 0) {
		const digit = (remaining - 1) % 26;
		letter = String.fromCharCode(65 + digit) + letter;
		remaining = Math.floor((remaining - 1) / 26);
	}
	return letter;
}

// Return the letter of every node of a piece by node id, given the nodes oldest first.
export function letter_nodes(nodes: { id: string }[]): Map<string, string> {
	return new Map(nodes.map((node, index) => [node.id, node_letter(index)]));
}

// Return the number of every step, counting only kept steps; a rejected step has none.
export function number_steps(steps: { is_rejected: boolean }[]): (number | null)[] {
	let number = 0;
	return steps.map((step) => (step.is_rejected ? null : (number += 1)));
}

// Return the name of a step, such as "B2", from its node's letter and its number.
export function step_label(letter: string, step_number: number): string {
	return `${letter}${step_number}`;
}
