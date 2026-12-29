export const GEO_ERRORS={
    'permission-denied':'Permita a localização precisa para registrar sua chegada.',
    'position-unavailable':'Não foi possível obter a localização. Ative o GPS e tente novamente ao ar livre.',
    'position-timeout':'O GPS demorou para responder. Tente novamente.',
    'invalid-position':'Não foi possível obter uma localização válida.',
    'stale-position':'A localização está desatualizada. Tente novamente.',
    'imprecise-position':'O GPS não está preciso o suficiente para confirmar a chegada no raio de 30 m. Tente novamente ao ar livre.',
    'outside-radius':'Você está fora do raio de 30 m do local da pelada.',
    'venue-required':'Selecione um local válido no Google Maps antes do check-in.',
    'venue-unavailable':'Não foi possível localizar o endereço da pelada.',
    'venue-changed':'O local foi alterado. Atualize a agenda e tente novamente.',
    'venue-locked':'Não é possível alterar o local enquanto houver chegadas registradas.',
    'checkin-closed':'O check-in não está disponível neste horário.',
    'event-closed':'Esta pelada não está mais disponível para alteração.',
    'invalid-event':'Confira a data, o local e as vagas da pelada.',
    'invalid-search':'Digite pelo menos 3 caracteres para buscar um local.',
    'google-unconfigured':'A busca de endereços ainda não está configurada.',
    'google-unavailable':'O Google Maps está indisponível. Tente novamente mais tarde.',
    'geo-rate-limit':'Muitas tentativas. Aguarde antes de tentar novamente.',
    'group-access':'Você não tem permissão para realizar esta ação.',
};
const geoError=reason=>Object.assign(new Error(reason),{details:{reason}});
export const getFreshPosition=(geolocation=globalThis.navigator?.geolocation)=>new Promise((resolve,reject)=>{
    if(!geolocation){reject(geoError('position-unavailable'));return;}
    geolocation.getCurrentPosition(position=>{
        const {latitude,longitude,accuracy}=position.coords||{};
        if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||!Number.isFinite(accuracy)||accuracy<=0||!Number.isFinite(position.timestamp)){reject(geoError('invalid-position'));return;}
        if(accuracy>30){reject(geoError('imprecise-position'));return;}
        resolve({latitude,longitude,accuracy,timestamp:position.timestamp});
    },error=>reject(geoError(({1:'permission-denied',2:'position-unavailable',3:'position-timeout'})[error.code]||'position-unavailable')),{enableHighAccuracy:true,maximumAge:0,timeout:20000});
});
export const agendaErrorMessage=error=>GEO_ERRORS[error?.details?.reason]||'Não foi possível salvar. Confira a internet e tente novamente.';
