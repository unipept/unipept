import {ref, Ref} from "vue";

import {DEFAULT_API_BASE_URL} from "@/logic/Constants";
import Protein from "@/logic/ontology/proteins/Protein";
import Pept2protCommunicator from "@/logic/communicators/unipept/protein/Pept2protCommunicator";


export default function useProteinProcessor(
    baseUrl = DEFAULT_API_BASE_URL
) {
    const proteins: Ref<Protein[]> = ref([]);

    const process = async (peptide: string, equate: boolean, tryptic: boolean) => {
        const pept2protCommunicator = new Pept2protCommunicator(baseUrl);
        const pept2protResponses = await pept2protCommunicator.getResponses(peptide, equate, tryptic);

        proteins.value = pept2protResponses.map(p => {
            return {
                id: p.uniprot_id,
                name: p.protein_name,
                databaseType: "Unknown",
                taxonId: p.taxon_id,
                ecReferences: p.ec_references.split(" "),
                goReferences: p.go_references.split(" "),
                interproReferences: p.interpro_references.split(" ")
            }
        })
    }

    return {
        proteins,

        process
    }
}
