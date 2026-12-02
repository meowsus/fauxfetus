<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import UpdateNotification from './UpdateNotification.svelte';

	// On the real site the layout subscribes to kit's version-check state
	// and feeds it down as the `pending` prop; the workbench pins the
	// prop directly to control the pill's visibility.
	const { Story } = defineMeta({
		component: UpdateNotification,
		title: 'Global/UpdateNotification'
	});
</script>

<Story name="Visible while an update is pending" asChild>
	<UpdateNotification pending={true} />
</Story>

<Story name="Dormant between deploys" asChild>
	<UpdateNotification pending={false} />
</Story>
